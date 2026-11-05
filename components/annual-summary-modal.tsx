import { createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import styled from 'styled-components';
import { FaTimes } from 'react-icons/fa';
import type { AnnualSummaryData } from '@/types/summary';
import { AnnualSummarySlides } from './annual-summary-slides';

const ModalOverlay = styled.div<{ $isOpen: boolean }>`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(20, 19, 17, 0.84);
  z-index: 999999;
  display: ${props => props.$isOpen ? 'flex' : 'none'};
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding: 56px 16px 20px;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
`;

const ModalContent = styled.div`
  position: relative;
  width: min(720px, 100%, calc((100vh - 148px) * 4 / 3));
  width: min(720px, 100%, calc((100dvh - 148px) * 4 / 3));
  aspect-ratio: 4 / 3;
  flex-shrink: 0;
  background: #fcfaf5;
  border: 1px solid rgba(221, 199, 161, 0.22);
  border-radius: 24px;
  overflow: hidden;
  box-sizing: border-box;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.35);

  @media (max-width: 540px) and (min-height: 480px) {
    width: 100%;
    height: min(620px, calc(100vh - 148px));
    height: min(620px, calc(100dvh - 148px));
    aspect-ratio: auto;
    border-radius: 20px;
  }
`;

const CloseButton = styled.button`
  position: absolute;
  top: 12px;
  right: 16px;
  width: 36px;
  height: 36px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: white;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  transition: background 0.2s;

  &:hover {
    background: rgba(255, 255, 255, 0.18);
  }

  &:focus-visible {
    outline: 2px solid #e0b66b;
    outline-offset: 3px;
  }
`;

// 遮罩层上的控制按钮容器（幻灯片通过 portal 渲染进来，不遮挡幻灯片内容）
const ControlsHost = styled.div`
  position: relative;
  flex-shrink: 0;
  z-index: 5;
`;

interface AnnualSummaryModalProps {
  data: AnnualSummaryData | null;
  isOpen: boolean;
  onClose: () => void;
}

function AnnualSummaryModal({ data, isOpen, onClose }: AnnualSummaryModalProps) {
  const [controlsHost, setControlsHost] = useState<HTMLDivElement | null>(null);

  if (!isOpen || !data) {
    return null;
  }

  return (
    <ModalOverlay $isOpen={isOpen}>
      <CloseButton onClick={onClose} aria-label="关闭年度总结" title="关闭年度总结">
        <FaTimes size={16} />
      </CloseButton>
      <ModalContent>
        <AnnualSummarySlides data={data} controlsHost={controlsHost} />
      </ModalContent>
      <ControlsHost ref={setControlsHost} />
    </ModalOverlay>
  );
}

let modalRoot: ReturnType<typeof createRoot> | null = null;
let modalContainer: HTMLDivElement | null = null;

function ModalWrapper({ data }: { data: AnnualSummaryData }) {
  const [isOpen, setIsOpen] = useState(true);

  function handleClose() {
    setIsOpen(false);
    setTimeout(() => {
      if (modalContainer) {
        modalContainer.remove();
        modalContainer = null;
        modalRoot = null;
      }
    }, 300);
  }

  return createElement(AnnualSummaryModal, {
    data,
    isOpen,
    onClose: handleClose,
  });
}

export function showAnnualSummaryModal(data: AnnualSummaryData): void {
  if (!modalContainer) {
    modalContainer = document.createElement('div');
    modalContainer.id = 'v2ex-stats-annual-summary-modal';
    document.body.appendChild(modalContainer);
    modalRoot = createRoot(modalContainer);
  }

  modalRoot!.render(createElement(ModalWrapper, { data }));
}
