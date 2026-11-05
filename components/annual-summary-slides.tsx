import { createElement, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styled, { css, keyframes } from 'styled-components';
import {
  FaChevronLeft,
  FaChevronRight,
  FaCoins,
  FaCommentDots,
  FaDownload,
  FaEye,
  FaEyeSlash,
  FaFire,
  FaHeart,
  FaPenNib,
  FaSignInAlt,
  FaStar,
  FaTrophy,
} from 'react-icons/fa';
import type { IconType } from 'react-icons';
import { toPng } from 'html-to-image';
import type { AnnualSummaryData, Title } from '@/types/summary';
import { getIsDarkMode } from '@/service/utils';

const REPORT_ACTION_RGB = '121, 96, 57';
const REPORT_BACKGROUND = { light: '#fcfaf5', dark: '#201f1c' };
const AVATAR_EXPORT_PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140"><rect width="140" height="140" fill="#e7dfd1"/><text x="70" y="92" text-anchor="middle" font-family="Georgia,serif" font-size="64" fill="#a56d26">V</text></svg>')}`;

// ==================== 成就（称号）展示配置 ====================

// 稀有度配置：按 priority(1-4) 映射为 青铜/白银/黄金/钻石
const TIER_CONFIG = [
  { label: '青铜', glow: 'rgba(169, 113, 72, 0.35)' },
  { label: '白银', glow: 'rgba(142, 158, 171, 0.35)' },
  { label: '黄金', glow: 'rgba(230, 167, 0, 0.4)' },
  { label: '钻石', glow: 'rgba(16, 185, 129, 0.4)' },
];

const CATEGORY_META: Record<Title['category'], { icon: IconType; label: string }> = {
  login: { icon: FaSignInAlt, label: '登录' },
  content: { icon: FaCommentDots, label: '内容' },
  interaction: { icon: FaHeart, label: '互动' },
  wealth: { icon: FaCoins, label: '财富' },
  activity: { icon: FaFire, label: '活跃' },
};

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function getTier(priority: number): number {
  return Math.min(Math.max(priority, 1), 4);
}

// ==================== 动画 keyframes ====================

// 上浮淡入：用于标题、统计块、热力图等数据出现
const fadeInUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

// 缩放弹入：用于成就徽章、奖牌卡
const popIn = keyframes`
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
`;

// ==================== 页面背景与装饰 ====================

const SlidesContainer = styled.div<{ $isDarkMode: boolean }>`
  width: 100%;
  height: 100%;
  --paper: ${props => props.$isDarkMode ? REPORT_BACKGROUND.dark : REPORT_BACKGROUND.light};
  --ink: ${props => props.$isDarkMode ? '#f3ebde' : '#302c27'};
  --muted: ${props => props.$isDarkMode ? '#baac96' : '#7b6c59'};
  --gold: ${props => props.$isDarkMode ? '#dfb46d' : '#a56d26'};
  --border: ${props => props.$isDarkMode ? '#514838' : '#e3d8c7'};
  --card: ${props => props.$isDarkMode ? '#292722' : '#fffdf9'};
  --primary: ${props => props.$isDarkMode ? '#393022' : '#f2e7d4'};
  background: var(--paper);
  color: var(--ink);
  @media (prefers-reduced-motion: reduce) {
    &, & * { animation: none !important; transition: none !important; }
  }
  overflow: hidden;
  position: relative;
`;

const SlideWrapper = styled.div<{ $currentIndex: number; $totalSlides: number }>`
  display: flex;
  width: ${props => `${100 * props.$totalSlides}%`};
  height: 100%;
  transform: translateX(-${props => (props.$currentIndex * 100) / props.$totalSlides}%);
  transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
`;

const Slide = styled.div<{ $totalSlides: number }>`
  width: ${props => `${100 / props.$totalSlides}%`};
  height: 100%;
  flex-shrink: 0;
  overflow-y: auto;
  position: relative;
  container-type: inline-size;
  background: radial-gradient(ellipse at 95% 0%, #ba7d2c12, transparent 60%), var(--paper);
`;

const SlideContent = styled.div`
  min-height: 100%;
  box-sizing: border-box;
  padding: 24px 32px 20px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  text-align: left;
  @container (max-width: 480px) { padding: 20px 16px 16px; }
`;

const BrandHeader = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  color: var(--muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.5px;
`;

const BrandFooter = styled(BrandHeader)`
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--border);
  font-weight: 500;
`;

const SectionIntro = styled.p`
  margin: 0 0 20px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.7;
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 12px;
  &:has(> :nth-child(3)) { grid-template-columns: 1.3fr 1fr 1fr; }
  @container (max-width: 480px) {
    &, &:has(> :nth-child(3)) { grid-template-columns: 1fr; }
  }
`;

const SlideTitle = styled.div<{ $active: boolean }>`
  flex-shrink: 0;
  margin-top: 28px;
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  ${props => props.$active && css`animation: ${fadeInUp} 0.5s ease both;`}
`;

const SectionIcon = styled.div`
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--gold);
  font-size: 15px;
  background: var(--primary);
  border: 1px solid var(--border);
`;

const Subtitle = styled.h2<{ $isDarkMode: boolean }>`
  font-size: 20px;
  font-weight: 700;
  margin: 0;
  color: var(--ink);
`;

const SlideBody = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: stretch;
  min-width: 0;
  padding: 8px 0 24px;
`;

// ==================== 数据统计 ====================

const StatGroup = styled.div<{ $active: boolean; $delay: number }>`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  padding: 24px 16px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--card);
  &:first-child { background: var(--primary); }
  @container (max-width: 480px) { padding: 18px; }
  ${props => props.$active && css`
    animation: ${fadeInUp} 0.55s ease ${props.$delay}ms both;
  `}
`;

const StatNumber = styled.div<{ $characters: number }>`
  font-size: 32px;
  font-size: min(40px, ${props => 150 / props.$characters}cqi);
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: -1px;
  margin-bottom: 8px;
  color: var(--gold);
  white-space: nowrap;
  max-width: 100%;
  ${StatGroup}:first-child & { font-size: min(48px, ${props => 150 / props.$characters}cqi); }
`;

const StatLabel = styled.div<{ $isDarkMode: boolean; $active?: boolean; $delay?: number }>`
  font-size: 14px;
  color: var(--muted);
  line-height: 1.5;
  ${props => props.$active && css`
    animation: ${fadeInUp} 0.5s ease ${props.$delay ?? 0}ms both;
  `}
`;

// ==================== 封面 ====================

const CoverYearTitleLine = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: baseline;
  width: 100%;
  margin-bottom: 14px;
`;

const CoverYear = styled.div<{ $active: boolean }>`
  grid-column: 2;
  justify-self: center;
  font-size: clamp(64px, 14cqi, 96px);
  font-weight: 800;
  letter-spacing: -5px;
  line-height: 1;
  margin: 0;
  color: var(--gold);
  ${props => props.$active && css`animation: ${fadeInUp} 0.6s ease 0.2s both;`}
  @container (max-width: 520px) {
    font-size: 54px;
    letter-spacing: -3px;
  }
`;

const CoverTitle = styled.h1<{ $isDarkMode: boolean; $active: boolean }>`
  grid-column: 3;
  justify-self: start;
  margin: 0 0 0 10px;
  color: var(--ink);
  font-size: clamp(16px, 5cqi, 27px);
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  ${props => props.$active && css`animation: ${fadeInUp} 0.6s ease 0.35s both;`}
`;

const CoverIdentityLine = styled.div`
  display: flex;
  justify-content: center;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  max-width: 100%;
  margin-bottom: 22px;
`;

const CoverUser = styled.div<{ $isDarkMode: boolean; $active: boolean }>`
  max-width: 100%;
  overflow-wrap: anywhere;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--ink);
  ${props => props.$active && css`animation: ${fadeInUp} 0.6s ease 0.05s both;`}
`;

const Tagline = styled.div<{ $isDarkMode: boolean; $active: boolean }>`
  font-size: 13px;
  color: var(--muted);
  line-height: 1.7;
  ${props => props.$active && css`animation: ${fadeInUp} 0.6s ease 0.15s both;`}
`;

const CoverLayout = styled(SlideBody)`
  align-items: center;
  justify-content: center;
  gap: 22px;
  padding: 16px 0;
  text-align: center;
`;

const CoverIdentityContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  min-width: 0;
`;

const CoverDecoration = styled.span`
  width: 156px;
  height: 156px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid var(--gold);
  border-radius: 50%;
  box-shadow: 0 0 0 18px #ba7d2c0a, 0 0 0 36px #ba7d2c05;
  color: var(--gold);
  font-family: Georgia, serif;
  font-size: 64px;
  overflow: hidden;
  @container (max-width: 520px) {
    width: 112px;
    height: 112px;
    font-size: 48px;
  }
`;

const CoverAvatar = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

function CoverIdentity({ avatarUrl, username }: { avatarUrl?: string; username: string }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  return (
    <CoverDecoration>
      {avatarUrl && failedUrl !== avatarUrl ? (
        <CoverAvatar src={avatarUrl} alt={`${username} 的头像`} onError={() => setFailedUrl(avatarUrl)} />
      ) : <span aria-hidden="true">V</span>}
    </CoverDecoration>
  );
}

// ==================== 成就章（统计页底部） ====================

const SlideTitlesContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 8px;
  margin-top: 20px;
`;

const AchievementChip = styled.span<{ $tier: number; $active: boolean; $delay: number }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink);
  background: var(--primary);
  border: 1px solid ${props => TIER_CONFIG[props.$tier - 1].glow};
  max-width: 100%;
  box-sizing: border-box;
  overflow-wrap: anywhere;
  ${props => props.$active && css`
    animation: ${popIn} 0.45s ease ${props.$delay}ms both;
  `}
`;

// ==================== 年度成就页（奖牌墙） ====================

const AchievementsLayout = styled(SlideContent)``;

const AchievementsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
  margin-bottom: 24px;
  @container (max-width: 560px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @container (max-width: 360px) { grid-template-columns: minmax(0, 1fr); }
`;

const MedalCard = styled.div<{ $tier: number; $isDarkMode: boolean; $active: boolean; $delay: number }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
  padding: 14px 10px;
  border-radius: 16px;
  box-sizing: border-box;
  background: var(--card);
  border: 1px solid var(--border);
  ${props => props.$active && css`
    animation: ${popIn} 0.45s ease ${props.$delay}ms both;
  `}
`;

const MedalIcon = styled.div<{ $tier: number }>`
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--gold);
  font-size: 20px;
  background: var(--primary);
  border: 1px solid ${props => TIER_CONFIG[props.$tier - 1].glow};
`;

const MedalName = styled.div<{ $isDarkMode: boolean }>`
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
  text-align: center;
`;

const MedalDesc = styled.div<{ $isDarkMode: boolean }>`
  font-size: 11px;
  color: var(--muted);
  text-align: center;
  line-height: 1.4;
`;

const MedalTag = styled.span<{ $tier: number }>`
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 600;
  color: var(--ink);
  background: var(--primary);
  border: 1px solid ${props => TIER_CONFIG[props.$tier - 1].glow};
`;

// ==================== 热力图 ====================

const HeatmapContainer = styled.div<{ $active: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  --heat-cell: clamp(6px, calc((100cqi - 144px) / 24), 12px);
  gap: 4px;
  margin: 16px 0;
  max-width: 100%;
  ${props => props.$active && css`animation: ${fadeInUp} 0.6s ease 0.15s both;`}
`;

const HeatmapRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
`;

const HeatmapCell = styled.div<{ $intensity: number; $isDarkMode: boolean }>`
  width: var(--heat-cell);
  height: var(--heat-cell);
  flex-shrink: 0;
  border-radius: 2px;
  background: ${props => {
    const intensity = props.$intensity;
    if (intensity === 0) {
      return props.$isDarkMode ? '#2d2d2d' : '#ebedf0';
    }
    const colors = props.$isDarkMode 
      ? ['#0e4429', '#006d32', '#26a641', '#39d353']
      : ['#9be9a8', '#40c463', '#30a14e', '#216e39'];
    const index = Math.min(Math.floor(intensity * 4), 3);
    return colors[index];
  }};
`;

const HeatmapLabel = styled.div<{ $isDarkMode: boolean }>`
  font-size: 10px;
  color: ${props => props.$isDarkMode ? '#999' : '#666'};
  width: 24px;
  text-align: right;
  margin-right: 4px;
`;

const HeatmapHourLabels = styled.div`
  display: flex;
  gap: 2px;
  margin-left: 30px;
`;

const HeatmapHourLabel = styled.div<{ $isDarkMode: boolean }>`
  width: var(--heat-cell);
  flex-shrink: 0;
  font-size: 8px;
  color: ${props => props.$isDarkMode ? '#999' : '#666'};
  text-align: center;
`;

const HeatmapLegend = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 12px;
`;

const HeatmapLegendLabel = styled.span<{ $isDarkMode: boolean }>`
  font-size: 10px;
  color: ${props => props.$isDarkMode ? '#999' : '#666'};
`;

// ==================== 控制按钮（渲染到遮罩层，不遮挡幻灯片） ====================

const ControlsBar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid #ffffff30;
  border-radius: 40px;
  background: #302e29;
  box-shadow: 0 8px 24px #00000020;
  button:focus-visible { outline: 2px solid #dfb46d; outline-offset: 3px; }
  @media (max-width: 380px) { gap: 2px; padding: 6px; }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
`;

const NavButton = styled.button`
  width: 36px;
  height: 36px;
  border: none;
  background: rgba(255, 255, 255, 0.16);
  color: white;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;

  &:hover {
    background: rgba(255, 255, 255, 0.3);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
`;

const PageIndicator = styled.div`
  color: #fff;
  font-size: 14px;
  padding: 0 8px;
  min-width: 44px;
  text-align: center;
`;

const ControlsDivider = styled.div`
  width: 1px;
  height: 24px;
  background: rgba(255, 255, 255, 0.28);
  margin: 0 4px;
`;

const ActionButton = styled.button`
  width: 36px;
  height: 36px;
  border: none;
  background: rgba(${REPORT_ACTION_RGB}, 0.9);
  color: white;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;

  &:hover {
    background: rgba(${REPORT_ACTION_RGB}, 1);
  }
`;

// ==================== 工具函数 ====================

function getSlideRelatedTitles(titles: AnnualSummaryData['titles'], slideType: string) {
  const prefixMap: Record<string, string[]> = {
    login: ['login-'],
    reply: ['reply-'],
    post: ['post-'],
    thank: ['thank-'],
    receivedThank: ['received-thank-'],
    balance: ['balance-'],
    heatmap: ['activity-'],
  };

  const prefixes = prefixMap[slideType];
  if (!prefixes) return [];

  return titles.filter(title => 
    prefixes.some(prefix => title.id.startsWith(prefix))
  );
}

function hasActivityData(data: AnnualSummaryData['stats']['activityHeatmap']): boolean {
  if (!data || !data.data || data.data.length === 0) return false;
  return data.maxValue > 0;
}

function AnimatedNumber({ value, active, duration = 900 }: { value: number; active: boolean; duration?: number }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!active) return;
    const startTime = Date.now();
    let rafId = 0;

    const animate = () => {
      const now = Date.now();
      const progress = Math.min((now - startTime) / duration, 1);
      // easeOutCubic：先快后慢
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * eased));

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [active, value, duration]);

  return <StatNumber $characters={Math.max(value.toLocaleString().length, 1)}>{displayValue.toLocaleString()}</StatNumber>;
}

interface AnnualSummarySlidesProps {
  data: AnnualSummaryData;
  controlsHost?: HTMLElement | null;
}

export function AnnualSummarySlides({ data, controlsHost }: AnnualSummarySlidesProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isPrivacyMode, setIsPrivacyMode] = useState(false);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    setIsDarkMode(getIsDarkMode());
  }, []);

  const showHeatmap = hasActivityData(data.stats.activityHeatmap);
  const totalSlides = showHeatmap ? 9 : 8;
  const { stats, titles } = data;
  const heatmapIndex = showHeatmap ? 7 : -1;
  const titlesIndex = showHeatmap ? 8 : 7;

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < totalSlides - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleDownload = async () => {
    const currentSlide = slideRefs.current[currentIndex];
    if (!currentSlide) return;
    
    try {
      const dataUrl = await toPng(currentSlide, {
        pixelRatio: 2,
        imagePlaceholder: AVATAR_EXPORT_PLACEHOLDER,
        backgroundColor: isDarkMode ? REPORT_BACKGROUND.dark : REPORT_BACKGROUND.light,
        skipFonts: true,
        cacheBust: true,
        filter: (node: HTMLElement) => {
          // 跳过可能导致问题的节点
          if (node.tagName === 'SCRIPT' || node.tagName === 'LINK') {
            return false;
          }
          return true;
        },
      });
      
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `v2ex-annual-summary-${data.year}-page-${currentIndex + 1}.png`;
      a.click();
    } catch (error) {
      console.error('导出失败:', error);
    }
  };

  const renderStat = (value: number, label: string, key: string, blockIndex: number, slideIndex: number) => {
    const active = currentIndex === slideIndex;
    return createElement(
      StatGroup,
      { key, $active: active, $delay: 120 + blockIndex * 130 },
      createElement(AnimatedNumber, { value, active }),
      createElement(StatLabel, { $isDarkMode: isDarkMode }, label)
    );
  };

  const renderHeader = () => (
    <BrandHeader><span>V2EX / ANNUAL REPORT</span><span>{data.year}</span></BrandHeader>
  );

  const renderFooter = (index: number) => (
    <BrandFooter>
      <span>V2EX STATS · {data.year}</span>
      <span>{String(index + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}</span>
    </BrandFooter>
  );

  const sectionIntros: Record<string, string> = {
    login: '每一次相遇，都是这一年的足迹。',
    reply: '在对话中，留下你的声音。',
    post: '把想法写下来，与社区分享。',
    thank: '用感谢，回应值得珍惜的分享。',
    receivedThank: '你的分享，也收到了温暖的回应。',
    balance: '回看这一年的铜币往来。',
  };

  const renderStatSlide = (
    index: number,
    slideType: string,
    sectionText: string,
    icon: IconType,
    statBlocks: ReturnType<typeof renderStat>[]
  ) => {
    const active = currentIndex === index;
    return (
      <Slide key={index} $totalSlides={totalSlides} ref={(el) => { slideRefs.current[index] = el; }}>
        <SlideContent>
          {renderHeader()}
          <SlideTitle $active={active}>
            <SectionIcon>{createElement(icon)}</SectionIcon>
            <Subtitle $isDarkMode={isDarkMode}>{sectionText}</Subtitle>
          </SlideTitle>
          <SectionIntro>{sectionIntros[slideType]}</SectionIntro>
          <SlideBody>
            <StatsGrid>{statBlocks}</StatsGrid>
            {renderAchievementChips(slideType, active)}
          </SlideBody>
          {renderFooter(index)}
        </SlideContent>
      </Slide>
    );
  };

  const renderAchievementChips = (slideType: string, active: boolean) => {
    const related = getSlideRelatedTitles(titles, slideType);
    if (related.length === 0) return null;

    return createElement(
      SlideTitlesContainer,
      null,
      related.map((title, i) =>
        createElement(
          AchievementChip,
          { key: title.id, $tier: getTier(title.priority), $active: active, $delay: 450 + i * 90 },
          createElement(CATEGORY_META[title.category].icon, { size: 10 }),
          title.name
        )
      )
    );
  };

  const renderHeatmap = (active: boolean) => {
    const { data: heatmapData, maxValue } = stats.activityHeatmap;
    
    return (
      <HeatmapContainer $active={active}>
        <HeatmapHourLabels>
          {Array.from({ length: 24 }, (_, i) => (
            <HeatmapHourLabel key={i} $isDarkMode={isDarkMode}>
              {i % 3 === 0 ? i : ''}
            </HeatmapHourLabel>
          ))}
        </HeatmapHourLabels>
        {WEEKDAY_LABELS.map((label, weekday) => (
          <HeatmapRow key={weekday}>
            <HeatmapLabel $isDarkMode={isDarkMode}>{label}</HeatmapLabel>
            {Array.from({ length: 24 }, (_, hour) => {
              const value = heatmapData[weekday]?.[hour] ?? 0;
              const intensity = maxValue > 0 ? value / maxValue : 0;
              return (
                <HeatmapCell
                  key={hour}
                  $intensity={intensity}
                  $isDarkMode={isDarkMode}
                  title={`周${label} ${hour}:00 - ${value} 次活动`}
                />
              );
            })}
          </HeatmapRow>
        ))}
        <HeatmapLegend>
          <HeatmapLegendLabel $isDarkMode={isDarkMode}>少</HeatmapLegendLabel>
          {[0, 0.25, 0.5, 0.75, 1].map((intensity, i) => (
            <HeatmapCell key={i} $intensity={intensity} $isDarkMode={isDarkMode} />
          ))}
          <HeatmapLegendLabel $isDarkMode={isDarkMode}>多</HeatmapLegendLabel>
        </HeatmapLegend>
      </HeatmapContainer>
    );
  };

  const renderSlide = (index: number) => {
    switch (index) {
      case 0:
        return (
          <Slide key={0} $totalSlides={totalSlides} ref={(el) => { slideRefs.current[0] = el; }}>
            <SlideContent>
              {renderHeader()}
              <CoverLayout>
                <CoverIdentity avatarUrl={data.avatarUrl} username={data.username} />
                <CoverIdentityContent>
                  <CoverIdentityLine>
                    <CoverUser $active={currentIndex === 0} $isDarkMode={isDarkMode}>@{data.username}</CoverUser>
                    <Tagline $active={currentIndex === 0} $isDarkMode={isDarkMode}>感谢你陪伴 V2EX 又一年</Tagline>
                  </CoverIdentityLine>
                  <CoverYearTitleLine>
                    <CoverYear $active={currentIndex === 0}>{data.year}</CoverYear>
                    <CoverTitle $active={currentIndex === 0} $isDarkMode={isDarkMode}>年度总结</CoverTitle>
                  </CoverYearTitleLine>
                </CoverIdentityContent>
              </CoverLayout>
              {renderFooter(0)}
            </SlideContent>
          </Slide>
        );

      case 1:
        return renderStatSlide(1, 'login', '登录统计', FaSignInAlt, [
          renderStat(stats.login.totalCount, '总登录次数', 'login-count', 0, 1),
          renderStat(stats.login.totalCoins, '获得铜币', 'login-coins', 1, 1),
          renderStat(stats.login.consecutiveDays, `连续登录 ${stats.login.consecutiveDays} 天`, 'login-days', 2, 1),
        ]);

      case 2:
        return renderStatSlide(2, 'reply', '回复统计', FaCommentDots, [
          renderStat(stats.reply.totalCount, '总回复次数', 'reply-count', 0, 2),
          renderStat(stats.reply.totalCoinsSpent, '消耗铜币', 'reply-coins', 1, 2),
        ]);

      case 3:
        return renderStatSlide(3, 'post', '发帖统计', FaPenNib, [
          renderStat(stats.post.totalCount, '总发帖次数', 'post-count', 0, 3),
          renderStat(stats.post.totalCoinsSpent, '消耗铜币', 'post-coins', 1, 3),
        ]);

      case 4:
        return renderStatSlide(4, 'thank', '感谢统计', FaHeart, [
          renderStat(stats.thank.totalCount, '感谢他人次数', 'thank-count', 0, 4),
          renderStat(stats.thank.totalCoinsSpent, '消耗铜币', 'thank-coins', 1, 4),
        ]);

      case 5:
        return renderStatSlide(5, 'receivedThank', '收到感谢', FaStar, [
          renderStat(stats.receivedThank.totalCount, '收到感谢次数', 'received-thank-count', 0, 5),
          renderStat(stats.receivedThank.totalCoinsReceived, '获得铜币', 'received-thank-coins', 1, 5),
        ]);

      case 6:
        return renderStatSlide(6, 'balance', '铜币收支', FaCoins, [
          renderStat(stats.balance.totalIncome, '总收入', 'balance-income', 0, 6),
          renderStat(stats.balance.totalExpense, '总支出', 'balance-expense', 1, 6),
          renderStat(stats.balance.netChange, '净变化', 'balance-net', 2, 6),
        ]);

      default:
        // 热力图页面（仅当 showHeatmap 为 true 时）
        if (index === heatmapIndex && showHeatmap) {
          const active = currentIndex === index;
          return (
            <Slide key={7} $totalSlides={totalSlides} ref={(el) => { slideRefs.current[7] = el; }}>
              <SlideContent>
                {renderHeader()}
                <SlideTitle $active={active}>
                  <SectionIcon>{createElement(FaFire)}</SectionIcon>
                  <Subtitle $isDarkMode={isDarkMode}>活动热力图</Subtitle>
                </SlideTitle>
                <SlideBody>
                  <StatLabel $isDarkMode={isDarkMode} $active={active} $delay={150}>你的活跃时间分布</StatLabel>
                  {renderHeatmap(active)}
                  {renderAchievementChips('heatmap', active)}
                </SlideBody>
                {renderFooter(index)}
              </SlideContent>
            </Slide>
          );
        }

        // 年度成就页
        if (index === titlesIndex) {
          const active = currentIndex === index;
          const sortedTitles = [...titles].sort((a, b) => b.priority - a.priority);
          return (
            <Slide key={index} $totalSlides={totalSlides} ref={(el) => { slideRefs.current[index] = el; }}>
              <AchievementsLayout>
                {renderHeader()}
                <SlideTitle $active={active}>
                  <SectionIcon>{createElement(FaTrophy)}</SectionIcon>
                  <Subtitle $isDarkMode={isDarkMode}>年度成就</Subtitle>
                </SlideTitle>
                <SectionIntro>每一枚勋章，都有你的故事。</SectionIntro>
                <AchievementsGrid>
                  {sortedTitles.map((title, i) => {
                    const tier = getTier(title.priority);
                    const meta = CATEGORY_META[title.category];
                    return createElement(
                      MedalCard,
                      { key: title.id, $tier: tier, $isDarkMode: isDarkMode, $active: active, $delay: 150 + i * 70 },
                      createElement(MedalIcon, { $tier: tier }, createElement(meta.icon)),
                      createElement(MedalName, { $isDarkMode: isDarkMode }, title.name),
                      createElement(
                        MedalDesc,
                        { $isDarkMode: isDarkMode },
                        isPrivacyMode ? title.thresholdDescription : title.description
                      ),
                      createElement(MedalTag, { $tier: tier }, `${TIER_CONFIG[tier - 1].label} · ${meta.label}`)
                    );
                  })}
                </AchievementsGrid>
                {renderFooter(index)}
              </AchievementsLayout>
            </Slide>
          );
        }

        return null;
    }
  };

  return (
    <SlidesContainer $isDarkMode={isDarkMode}>
      <SlideWrapper $currentIndex={currentIndex} $totalSlides={totalSlides}>
        {Array.from({ length: totalSlides }, (_, i) => renderSlide(i))}
      </SlideWrapper>
      {controlsHost && createPortal(
        <ControlsBar>
          <NavButton onClick={handlePrev} disabled={currentIndex === 0} aria-label="上一页">
            <FaChevronLeft />
          </NavButton>
          <PageIndicator>
            {currentIndex + 1} / {totalSlides}
          </PageIndicator>
          <NavButton onClick={handleNext} disabled={currentIndex === totalSlides - 1} aria-label="下一页">
            <FaChevronRight />
          </NavButton>
          <ControlsDivider />
          <ActionButton onClick={handleDownload} title="下载当前页面" aria-label="下载当前页面">
            <FaDownload />
          </ActionButton>
          {currentIndex === totalSlides - 1 && (
            <ActionButton onClick={() => setIsPrivacyMode(!isPrivacyMode)} title={isPrivacyMode ? '显示详细数据' : '隐藏详细数据'} aria-label={isPrivacyMode ? '显示详细数据' : '隐藏详细数据'} aria-pressed={isPrivacyMode}>
              {isPrivacyMode ? <FaEyeSlash /> : <FaEye />}
            </ActionButton>
          )}
        </ControlsBar>,
        controlsHost
      )}
    </SlidesContainer>
  );
}
