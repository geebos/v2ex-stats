// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnnualSummarySlides } from '@/components/annual-summary-slides';
import type { AnnualSummaryData } from '@/types/summary';
import { toPng } from 'html-to-image';

vi.mock('@/service/utils', () => ({ getIsDarkMode: () => false }));
vi.mock('html-to-image', () => ({ toPng: vi.fn().mockResolvedValue('data:image/png;base64,test') }));

function makeData(hasActivity = false): AnnualSummaryData {
  const timeDistribution = { byMonth: {}, byWeekday: {}, byHour: {}, peakHour: 0, peakWeekday: 0 };
  return {
    username: 'a-very-long-community-username', year: 2025, startDate: 0, endDate: 1,
    stats: {
      login: { totalCount: 0, totalCoins: 0, avgCoinsPerLogin: 0, consecutiveDays: 0, timeDistribution },
      reply: { totalCount: 0, totalCoinsSpent: 0, avgCoinsPerReply: 0, timeDistribution },
      post: { totalCount: 0, totalCoinsSpent: 0, avgCoinsPerPost: 0, timeDistribution },
      thank: { totalCount: 0, totalCoinsSpent: 0, avgCoinsPerThank: 0, topThankedUsers: [], timeDistribution },
      receivedThank: { totalCount: 0, totalCoinsReceived: 0, avgCoinsPerThank: 0, topThankedPosts: [], topThankedComments: [] },
      balance: { totalIncome: 999999999, totalExpense: 1000000000, netChange: -1, incomeByType: {}, expenseByType: {} },
      activityHeatmap: { data: Array.from({ length: 7 }, () => Array(24).fill(hasActivity ? 1 : 0)), maxValue: hasActivity ? 1 : 0 },
    },
    titles: [{ id: 'login-example', name: '测试成就', category: 'login', priority: 3, description: '已登录 286 次', thresholdDescription: '登录次数达到门槛' }],
  };
}

let root: Root;
let container: HTMLDivElement;
let controls: HTMLDivElement;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', vi.fn().mockReturnValue(1));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  container = document.createElement('div');
  controls = document.createElement('div');
  document.body.append(container, controls);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  controls.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function render(data: AnnualSummaryData) {
  await act(async () => root.render(createElement(AnnualSummarySlides, { data, controlsHost: controls })));
}

async function click(button: HTMLButtonElement) {
  await act(async () => button.click());
}

function nextButton() {
  return controls.querySelectorAll('button')[1] as HTMLButtonElement;
}

describe('年度总结视觉改版的功能回归', () => {
  it('封面使用真实头像，加载失败回退 V，缺失 URL 时不渲染破图', async () => {
    const data = makeData();
    data.avatarUrl = 'https://cdn.example.com/avatar.png';
    await render(data);
    const image = container.querySelector('img');
    expect(image?.getAttribute('src')).toBe(data.avatarUrl);
    expect(image?.getAttribute('alt')).toBe(`${data.username} 的头像`);
    const [identityLine, yearTitleLine] = Array.from(image!.parentElement!.nextElementSibling!.children);
    expect(Array.from(identityLine.children).map(element => element.textContent)).toEqual([
      `@${data.username}`,
      '感谢你陪伴 V2EX 又一年',
    ]);
    expect(Array.from(yearTitleLine.children).map(element => element.textContent)).toEqual(['2025', '年度总结']);
    await act(async () => image?.dispatchEvent(new Event('error')));
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('V');
    await render(makeData());
    expect(container.querySelector('img')).toBeNull();
  });

  it('无活动数据保留 8 页、封面用户名和零值统计，控件不进入报告', async () => {
    await render(makeData());
    expect(controls.textContent).toContain('1 / 8');
    expect(container.textContent).toContain('@a-very-long-community-username');
    expect(container.textContent).toContain('总登录次数');
    expect(container.textContent).not.toContain('活动热力图');
    expect(container.querySelector('button')).toBeNull();
    expect((controls.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    await click(nextButton());
    expect(controls.textContent).toContain('2 / 8');
  });

  it('有活动数据保留 9 页、7×24 热力图及首尾翻页限制', async () => {
    await render(makeData(true));
    expect(controls.textContent).toContain('1 / 9');
    expect(container.querySelectorAll('[title*="次活动"]')).toHaveLength(168);
    for (let i = 0; i < 8; i++) await click(nextButton());
    expect(controls.textContent).toContain('9 / 9');
    expect(nextButton().disabled).toBe(true);
    await click(controls.querySelector('button') as HTMLButtonElement);
    expect(controls.textContent).toContain('8 / 9');
  });

  it('成就页保留隐私切换，下载目标仍为不含外部控件的当前页', async () => {
    await render(makeData());
    for (let i = 0; i < 7; i++) await click(nextButton());
    expect(container.textContent).toContain('已登录 286 次');
    await click(controls.querySelector('button[title="隐藏详细数据"]') as HTMLButtonElement);
    expect(container.textContent).toContain('登录次数达到门槛');
    expect(container.textContent).not.toContain('已登录 286 次');
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await click(controls.querySelector('button[title="下载当前页面"]') as HTMLButtonElement);
    expect(toPng).toHaveBeenCalledOnce();
    const exported = vi.mocked(toPng).mock.calls[0][0];
    expect(exported.textContent).toContain('年度成就');
    expect(exported.querySelector('button')).toBeNull();
    expect(vi.mocked(toPng).mock.calls[0][1]).toMatchObject({ pixelRatio: 2 });
    expect(anchorClick).toHaveBeenCalledOnce();
  });
});
