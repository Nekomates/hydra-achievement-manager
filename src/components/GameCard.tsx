import React, { useEffect, useRef, useState } from 'react';
import { HardDrive, Cloud } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PlatinumIcon, WarningIcon } from './Icons';
import { getSteamLogoUrl, getSteamLogoFallbackUrl, isSteamLogoFallbackUrl } from '@/lib/steam-assets';
import { cn } from '@/lib/utils';

export interface GameCardProps {
  title: string;
  imageUrl: string;
  isImageLoaded?: boolean;
  backgroundFailed?: boolean;
  onImageLoad?: () => void;
  onImageError?: () => void;
  steamLogoId?: string;
  sourceIcon: React.ReactNode;
  sourceLabel: string;
  consoleName?: string | null;
  isInstalled?: boolean;
  installedLabel?: string;
  isCompleted?: boolean;
  completedLabel?: string;
  metadata?: React.ReactNode;
  achievementsCurrent?: number;
  achievementsTotal?: number;
  progressPercent?: number;
  totalOnlyMode?: boolean;
  achievementsTooltip?: string;
  warningLabel?: string;
  onClick: () => void;
}

const ExpandableBadge: React.FC<{
  icon: React.ReactNode;
  label: string;
  className?: string;
}> = ({ icon, label, className }) => {
  const [hovered, setHovered] = useState(false);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [labelWidth, setLabelWidth] = useState(0);

  useEffect(() => {
    if (labelRef.current) {
      setLabelWidth(labelRef.current.scrollWidth);
    }
  }, [label]);

  return (
    <span
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={() => {
        if (labelRef.current) {
          setLabelWidth(labelRef.current.scrollWidth);
        }
        setHovered(true);
      }}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'inline-flex h-6 items-center rounded-md backdrop-blur-md cursor-default',
        className,
      )}
      style={{
        paddingLeft: hovered ? 8 : 5,
        paddingRight: hovered ? 8 : 5,
        transition:
          'padding 280ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease, color 200ms ease',
      }}
    >
      <span className="flex size-3.5 shrink-0 items-center justify-center">{icon}</span>
      <span
        ref={labelRef}
        className="overflow-hidden whitespace-nowrap text-[11px] font-medium leading-none"
        style={{
          width: hovered ? `${labelWidth}px` : '0px',
          marginLeft: hovered ? '6px' : '0px',
          opacity: hovered ? 1 : 0,
          transition:
            'width 280ms cubic-bezier(0.22, 1, 0.36, 1), margin-left 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
        }}
      >
        {label}
      </span>
    </span>
  );
};

export const GameCard: React.FC<GameCardProps> = ({
  title,
  imageUrl,
  isImageLoaded = true,
  backgroundFailed = false,
  onImageLoad,
  onImageError,
  steamLogoId,
  sourceIcon,
  sourceLabel,
  consoleName,
  isInstalled,
  installedLabel,
  isCompleted = false,
  completedLabel,
  metadata,
  achievementsCurrent = 0,
  achievementsTotal = 0,
  progressPercent = 0,
  totalOnlyMode = false,
  achievementsTooltip,
  warningLabel,
  onClick,
}) => {
  const [hoverLogoFailed, setHoverLogoFailed] = useState(false);
  const [isCardHovered, setIsCardHovered] = useState(false);

  useEffect(() => {
    setHoverLogoFailed(false);
  }, [steamLogoId]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onMouseEnter={() => setIsCardHovered(true)}
      onMouseLeave={() => setIsCardHovered(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="group relative aspect-[16/9] overflow-hidden rounded-(--radius-card) bg-card shadow-card cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      {/* Artwork layer with smooth zoom on hover */}
      <div className="absolute inset-0 overflow-hidden bg-neutral-950">
        <div
          className="absolute inset-0 bg-cover bg-center will-change-transform"
          style={{
            backgroundImage: `url(${imageUrl})`,
            opacity: isImageLoaded ? 1 : 0,
            transform: isCardHovered ? 'scale(1.04)' : 'scale(1)',
            transition:
              'transform 450ms cubic-bezier(0.22, 1, 0.36, 1), opacity 400ms ease',
          }}
        />
        {(onImageLoad || onImageError) && (
          <img
            src={imageUrl}
            onError={onImageError}
            onLoad={onImageLoad}
            className="hidden"
            alt=""
          />
        )}
        {!isImageLoaded && (
          <div className="absolute inset-0 bg-muted/40 animate-pulse" />
        )}
        {backgroundFailed && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
            <WarningIcon className="text-amber-500/70" style={{ fontSize: 28 }} />
          </div>
        )}

        {/* Balanced top + bottom scrims for crisp contrast on any artwork */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/25" />
        {isCompleted && (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.08] via-transparent to-sky-200/[0.06]" />
        )}
      </div>

      {/* Optional Steam hover logo */}
      {steamLogoId && !hoverLogoFailed && (
        <img
          src={getSteamLogoUrl(steamLogoId)}
          alt=""
          className="pointer-events-none absolute top-2.5 left-2.5 z-10 h-9 max-w-[44%] object-contain object-left drop-shadow-md"
          style={{
            opacity: isCardHovered ? 1 : 0,
            transition: 'opacity 250ms ease',
          }}
          onError={(e) => {
            const img = e.target as HTMLImageElement;
            if (isSteamLogoFallbackUrl(img.src, steamLogoId)) setHoverLogoFailed(true);
            else img.src = getSteamLogoFallbackUrl(steamLogoId);
          }}
        />
      )}

      {/* Top-right expandable status pills */}
      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
        {warningLabel && (
          <ExpandableBadge
            icon={<WarningIcon className="h-3.5 w-3.5" />}
            label={warningLabel}
            className="bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
          />
        )}
        <ExpandableBadge
          icon={sourceIcon}
          label={sourceLabel}
          className="bg-black/50 text-white/90 hover:bg-black/65"
        />

        {consoleName && (
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="inline-flex h-6 max-w-[7rem] items-center rounded-md bg-black/50 px-2 text-[11px] font-medium text-white/90 backdrop-blur-md truncate">
                  {consoleName}
                </span>
              }
            />
            <TooltipContent side="bottom">{consoleName}</TooltipContent>
          </Tooltip>
        )}

        {isInstalled !== undefined && installedLabel && (
          <ExpandableBadge
            icon={
              isInstalled ? (
                <HardDrive className="h-3.5 w-3.5" />
              ) : (
                <Cloud className="h-3.5 w-3.5" />
              )
            }
            label={installedLabel}
            className={
              isInstalled
                ? 'bg-black/50 text-white/90 hover:bg-black/65'
                : 'bg-black/45 text-white/55 hover:bg-black/60 hover:text-white/80'
            }
          />
        )}

        {isCompleted && completedLabel && (
          <ExpandableBadge
            icon={<PlatinumIcon className="h-3.5 w-3.5" />}
            label={completedLabel}
            className="bg-white/20 text-white hover:bg-white/25"
          />
        )}
      </div>

      {/* Bottom content */}
      <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end p-3 text-white">
        <h3 className="truncate text-sm font-medium tracking-tight leading-snug text-white drop-shadow-sm">
          {title}
        </h3>

        {metadata && (
          <div className="mt-1 flex items-center gap-2 text-xs text-white/70 min-w-0">
            {metadata}
          </div>
        )}

        {totalOnlyMode ? (
          <div className="pointer-events-auto mt-1.5 flex items-center justify-end">
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-black/45 px-2 py-0.5 text-xs font-medium tabular-nums text-white/90 backdrop-blur-md">
                    <PlatinumIcon className="h-3 w-3 text-white/75" />
                    {achievementsTotal}
                  </span>
                }
              />
              <TooltipContent side="top">
                {achievementsTooltip ?? `${achievementsTotal}`}
              </TooltipContent>
            </Tooltip>
          </div>
        ) : (
          achievementsTotal > 0 && (
            <div className="mt-2 flex items-center gap-2.5">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    isCompleted ? 'bg-white' : 'bg-white/75 group-hover:bg-white',
                  )}
                  style={{ width: `${Math.min(100, progressPercent)}%` }}
                />
              </div>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="pointer-events-auto shrink-0 text-xs font-medium tabular-nums text-white/90">
                      {achievementsCurrent}
                      <span className="text-white/55">/{achievementsTotal}</span>
                    </span>
                  }
                />
                <TooltipContent side="top">{progressPercent}%</TooltipContent>
              </Tooltip>
            </div>
          )
        )}
      </div>
    </div>
  );
};
