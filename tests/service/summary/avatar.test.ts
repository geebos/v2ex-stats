// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAnnualSummaryAvatarUrl } from '@/service/summary/avatar';

const fetchMock = vi.fn();
beforeEach(() => {
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('年度总结首页头像', () => {
  it('首页读取当前用户头像而非第一个帖子作者头像，并转换协议相对 URL', async () => {
    document.body.innerHTML = '<a href="/member/other"><img class="avatar" src="/other.png"></a><a href="/member/alice"><img class="avatar" src="//cdn.example.com/alice.png"></a>';
    expect(await getAnnualSummaryAvatarUrl('alice')).toBe(`${location.protocol}//cdn.example.com/alice.png`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('支持个人信息卡片内未包裹链接的头像', async () => {
    document.body.innerHTML = '<div id="Rightbar"><div class="box"><img class="avatar" src="/avatar.png"></div></div>';
    expect(await getAnnualSummaryAvatarUrl('alice')).toBe(new URL('/avatar.png', location.origin).href);
  });

  it('非首页请求首页并基于首页解析相对路径，不读取当前帖子的头像', async () => {
    window.history.replaceState(null, '', '/t/123');
    document.body.innerHTML = '<img class="avatar" src="/wrong.png">';
    fetchMock.mockResolvedValue({ ok: true, text: async () => '<a href="/member/alice"><img class="avatar" src="avatars/alice.png"></a>' });
    expect(await getAnnualSummaryAvatarUrl('alice')).toBe(new URL('/avatars/alice.png', location.origin).href);
    expect(fetchMock).toHaveBeenCalledWith(`${location.origin}/`, expect.objectContaining({ credentials: 'same-origin', signal: expect.any(AbortSignal) }));
  });

  it('未找到当前用户头像时不误用帖子头像', async () => {
    document.body.innerHTML = '<a href="/member/other"><img class="avatar" src="/other.png"></a>';
    expect(await getAnnualSummaryAvatarUrl('alice')).toBeUndefined();
  });

  it('忽略空 src 和非 HTTP 图片 URL', async () => {
    for (const src of ['', 'javascript:alert(1)', 'data:text/html,bad']) {
      document.body.innerHTML = `<a href="/member/alice"><img class="avatar" src="${src}"></a>`;
      expect(await getAnnualSummaryAvatarUrl('alice')).toBeUndefined();
    }
  });

  it('请求失败、超时及 HTTP 错误时返回空值，不阻断总结', async () => {
    window.history.replaceState(null, '', '/t/123');
    fetchMock.mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'));
    expect(await getAnnualSummaryAvatarUrl('alice')).toBeUndefined();
    fetchMock.mockResolvedValueOnce({ ok: false });
    expect(await getAnnualSummaryAvatarUrl('alice')).toBeUndefined();
  });
});
