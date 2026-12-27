import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { Translations } from '../i18n';
import { clampWidgetCoord, createWidgetForScreen } from '../lib/screens';
import type {
  ModScreenEntry,
  ScreenDraft,
  ScreenViewMode,
  ScreenWidget,
  ScreenWidgetType,
} from '../types';
import { FileTextIcon, GridIcon, ScreenIcon } from './Icons';

export type ScreenZoomLevel = 1 | 2 | 3;

interface DragState {
  widgetId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
  w: number;
  h: number;
}

export interface ScreenBuilderHeaderProps {
  t: Translations;
  modId: string;
  entry: ModScreenEntry | null;
  draft: ScreenDraft;
  viewMode: ScreenViewMode;
  onViewModeChange: (mode: ScreenViewMode) => void;
  zoom: ScreenZoomLevel;
  onZoomChange: (zoom: ScreenZoomLevel) => void;
  snapGrid: boolean;
  onToggleSnapGrid: () => void;
  onOpenJson: (filePath: string) => void;
}

export function ScreenBuilderHeader({
  t,
  modId,
  entry,
  draft,
  viewMode,
  onViewModeChange,
  zoom,
  onZoomChange,
  snapGrid,
  onToggleSnapGrid,
  onOpenJson,
}: ScreenBuilderHeaderProps) {
  const title = draft.title.trim() || entry?.id || t.screenNewTitle;
  const registryLabel = entry
    ? modId
      ? `${modId}:${entry.id}`
      : entry.id
    : null;
  const showCanvasControls = viewMode !== 'code';

  return (
    <div className="viewport-toolbar screen-toolbar">
      <div className="viewport-toolbar-left">
        <span className="viewport-kind-pill">
          <ScreenIcon size={11} />
          <span>SCREEN</span>
        </span>
        <span className="viewport-title">{title}</span>
        {registryLabel && (
          <code className="inline-code viewport-id">{registryLabel}</code>
        )}
        <span className="flat-tag">
          {draft.width}×{draft.height}
        </span>
      </div>

      <div className="viewport-toolbar-right screen-toolbar-controls">
        <div
          className="viewport-mode-switch"
          role="tablist"
          aria-label={t.screenViewModeLabel}
        >
          {(['gui', 'split', 'code'] as ScreenViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              className={`viewport-mode-btn ${viewMode === mode ? 'active' : ''}`}
              onClick={() => onViewModeChange(mode)}
            >
              {mode === 'gui'
                ? t.modeGui
                : mode === 'split'
                  ? t.screenModeSplit
                  : t.modeCode}
            </button>
          ))}
        </div>

        {showCanvasControls && (
          <>
            <div className="viewport-mode-switch" role="group" aria-label="Zoom">
              {([1, 2, 3] as ScreenZoomLevel[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  className={`viewport-mode-btn ${zoom === z ? 'active' : ''}`}
                  aria-pressed={zoom === z}
                  onClick={() => onZoomChange(z)}
                >
                  {z}x
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`btn btn-compact ${snapGrid ? 'is-toggled' : ''}`}
              aria-pressed={snapGrid}
              onClick={onToggleSnapGrid}
              title={t.screenSnapGrid}
            >
              <GridIcon size={12} />
              <span>{t.screenSnapGrid}</span>
            </button>
          </>
        )}

        {entry && (
          <button
            type="button"
            className="btn btn-compact"
            onClick={() => onOpenJson(entry.filePath)}
            title={entry.filePath}
          >
            <FileTextIcon size={12} />
            <span>{t.openJson}</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface ScreenCanvasViewportProps {
  t: Translations;
  modId: string;
  entry: ModScreenEntry | null;
  draft: ScreenDraft;
  selectedWidgetId: string | null;
  zoom?: ScreenZoomLevel;
  snapGrid?: boolean;
  hideHeader?: boolean;
  viewMode?: ScreenViewMode;
  onViewModeChange?: (mode: ScreenViewMode) => void;
  onZoomChange?: (zoom: ScreenZoomLevel) => void;
  onToggleSnapGrid?: () => void;
  onSelectWidget: (id: string | null) => void;
  onChangeDraft: (updater: (prev: ScreenDraft) => ScreenDraft) => void;
  onOpenJson: (filePath: string) => void;
}

function drawMcPanelCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  ctx.clearRect(0, 0, width, height);
  if (width < 8 || height < 8) {
    px(0, 0, width, height, '#C6C6C6');
    return;
  }

  // Base fill
  px(0, 0, width, height, '#C6C6C6');

  // Outer 1px black border (leaving 2px corner notches)
  px(2, 0, width - 4, 1, '#000000');
  px(2, height - 1, width - 4, 1, '#000000');
  px(0, 2, 1, height - 4, '#000000');
  px(width - 1, 2, 1, height - 4, '#000000');

  // Inner 2px white highlight bevel on top & left
  px(2, 1, width - 5, 2, '#FFFFFF');
  px(1, 2, 2, height - 5, '#FFFFFF');

  // Inner 2px shadow bevel on bottom & right
  px(3, height - 3, width - 5, 2, '#555555');
  px(width - 3, 3, 2, height - 5, '#555555');

  // Top-left corner
  ctx.clearRect(0, 0, 2, 1);
  ctx.clearRect(0, 1, 1, 1);
  px(1, 1, 1, 1, '#000000');
  px(2, 2, 1, 1, '#FFFFFF');

  // Top-right corner
  ctx.clearRect(width - 2, 0, 2, 1);
  ctx.clearRect(width - 1, 1, 1, 1);
  px(width - 2, 1, 1, 1, '#000000');
  px(width - 3, 1, 1, 2, '#C6C6C6');
  px(width - 2, 2, 1, 1, '#C6C6C6');

  // Bottom-left corner
  ctx.clearRect(0, height - 1, 2, 1);
  ctx.clearRect(0, height - 2, 1, 1);
  px(1, height - 2, 1, 1, '#000000');
  px(1, height - 3, 2, 1, '#C6C6C6');
  px(2, height - 2, 1, 1, '#C6C6C6');

  // Bottom-right corner
  ctx.clearRect(width - 2, height - 1, 2, 1);
  ctx.clearRect(width - 1, height - 2, 1, 1);
  px(width - 2, height - 2, 1, 1, '#000000');
  px(width - 3, height - 3, 1, 1, '#555555');
}

function McSlotGraphic({ zoom, label }: { zoom: number; label?: string }) {
  const s = zoom;
  return (
    <div
      className="mc-slot"
      style={{
        width: 18 * s,
        height: 18 * s,
        borderTopWidth: s,
        borderLeftWidth: s,
        borderRightWidth: s,
        borderBottomWidth: s,
      }}
    >
      {label !== undefined && s >= 2 && (
        <span className="mc-slot-idx" style={{ fontSize: Math.max(8, 4.5 * s) }}>
          {label}
        </span>
      )}
    </div>
  );
}

function McProgressArrow({ w, h }: { w: number; h: number }) {
  const midY = Math.floor(h / 2);
  const shaftHalf = Math.max(1, Math.floor(h / 5));
  const headLen = Math.min(w - 3, Math.max(4, Math.min(Math.floor(h / 2) + 2, Math.floor((w * 2) / 5))));
  const shaftEnd = w - headLen;
  const points = [
    `0,${midY - shaftHalf}`,
    `${shaftEnd},${midY - shaftHalf}`,
    `${shaftEnd},0`,
    `${w},${midY}`,
    `${shaftEnd},${h}`,
    `${shaftEnd},${midY + shaftHalf + 1}`,
    `0,${midY + shaftHalf + 1}`,
  ].join(' ');

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className="mc-progress-svg"
      aria-hidden="true"
    >
      <polygon
        points={points}
        fill="#8B8B8B"
        stroke="#555555"
        strokeWidth="1"
        strokeLinejoin="miter"
      />
      <line
        x1="1"
        y1={midY + shaftHalf}
        x2={shaftEnd}
        y2={midY + shaftHalf}
        stroke="#FFFFFF"
        strokeWidth="0.7"
      />
    </svg>
  );
}

export function ScreenCanvasViewport({
  t,
  modId,
  entry,
  draft,
  selectedWidgetId,
  zoom: zoomProp,
  snapGrid: snapGridProp,
  hideHeader = false,
  viewMode = 'gui',
  onViewModeChange,
  onZoomChange,
  onToggleSnapGrid,
  onSelectWidget,
  onChangeDraft,
  onOpenJson,
}: ScreenCanvasViewportProps) {
  const [internalZoom, setInternalZoom] = useState<ScreenZoomLevel>(2);
  const [internalSnapGrid, setInternalSnapGrid] = useState<boolean>(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const panelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const zoom = zoomProp ?? internalZoom;
  const snapGrid = snapGridProp ?? internalSnapGrid;
  const handleZoomChange = onZoomChange ?? setInternalZoom;
  const handleToggleSnapGrid =
    onToggleSnapGrid ?? (() => setInternalSnapGrid((prev) => !prev));

  const isUnmanaged = Boolean(entry && !entry.managed);
  const title = draft.title.trim() || entry?.id || t.screenNewTitle;

  useEffect(() => {
    const canvas = panelCanvasRef.current;
    if (!canvas || isUnmanaged) return;
    drawMcPanelCanvas(canvas, draft.width, draft.height);
  }, [draft.width, draft.height, isUnmanaged]);

  const handleAddWidget = (type: ScreenWidgetType) => {
    if (isUnmanaged) return;
    const widget = createWidgetForScreen(type, draft);
    onChangeDraft((prev) => ({
      ...prev,
      widgets: [...prev.widgets, widget],
    }));
    onSelectWidget(widget.id);
    stageRef.current?.focus({ preventScroll: true });
  };

  const handleWidgetPointerDown = (
    e: PointerEvent<HTMLDivElement>,
    widget: ScreenWidget,
  ) => {
    if (isUnmanaged || e.button !== 0) return;
    e.stopPropagation();
    stageRef.current?.focus({ preventScroll: true });
    onSelectWidget(widget.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      widgetId: widget.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: widget.x,
      originY: widget.y,
      w: widget.w,
      h: widget.h,
    });
  };

  const handleWidgetPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const dx = Math.round((e.clientX - dragState.startClientX) / zoom);
    const dy = Math.round((e.clientY - dragState.startClientY) / zoom);
    const nextX = clampWidgetCoord(dragState.originX + dx, draft.width, dragState.w);
    const nextY = clampWidgetCoord(dragState.originY + dy, draft.height, dragState.h);

    onChangeDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === dragState.widgetId ? { ...w, x: nextX, y: nextY } : w,
      ),
    }));
  };

  const handleWidgetPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragState(null);
  };

  const handleCanvasKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isUnmanaged || !selectedWidgetId) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onChangeDraft((prev) => ({
        ...prev,
        widgets: prev.widgets.filter((w) => w.id !== selectedWidgetId),
      }));
      onSelectWidget(null);
      return;
    }

    const step = e.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    onChangeDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === selectedWidgetId
          ? {
              ...w,
              x: clampWidgetCoord(w.x + dx, prev.width, w.w),
              y: clampWidgetCoord(w.y + dy, prev.height, w.h),
            }
          : w,
      ),
    }));
  };

  const activeDragWidget = dragState
    ? draft.widgets.find((w) => w.id === dragState.widgetId) ?? null
    : null;

  const canvasW = draft.width * zoom;
  const canvasH = draft.height * zoom;
  const relativeTexturePath =
    modId && (entry?.id || draft.id.trim())
      ? `assets/${modId}/textures/gui/${entry?.id || draft.id.trim()}.png`
      : null;

  return (
    <section className="viewport-pane screen-viewport" aria-label={title}>
      {/* Top Noir Monochrome Chrome Toolbar */}
      {!hideHeader && (
        <ScreenBuilderHeader
          t={t}
          modId={modId}
          entry={entry}
          draft={draft}
          viewMode={viewMode}
          onViewModeChange={onViewModeChange ?? (() => {})}
          zoom={zoom}
          onZoomChange={handleZoomChange}
          snapGrid={snapGrid}
          onToggleSnapGrid={handleToggleSnapGrid}
          onOpenJson={onOpenJson}
        />
      )}

      {/* Compact Monochrome Widget Add Bar */}
      {!isUnmanaged && (
        <div className="screen-widget-bar" role="toolbar" aria-label="Add widget">
          <button
            type="button"
            className="btn btn-compact screen-add-btn"
            onClick={() => handleAddWidget('slot')}
          >
            {t.screenAddSlot}
          </button>
          <button
            type="button"
            className="btn btn-compact screen-add-btn"
            onClick={() => handleAddWidget('button')}
          >
            {t.screenAddButton}
          </button>
          <button
            type="button"
            className="btn btn-compact screen-add-btn"
            onClick={() => handleAddWidget('label')}
          >
            {t.screenAddLabel}
          </button>
          <button
            type="button"
            className="btn btn-compact screen-add-btn"
            onClick={() => handleAddWidget('progress')}
          >
            {t.screenAddProgress}
          </button>
          <button
            type="button"
            className="btn btn-compact screen-add-btn"
            onClick={() => handleAddWidget('player_inventory')}
          >
            {t.screenAddPlayerInv}
          </button>
        </div>
      )}

      {/* Center Canvas Stage */}
      <div
        ref={stageRef}
        className="viewport-stage screen-stage"
        tabIndex={0}
        onKeyDown={handleCanvasKeyDown}
        onPointerDown={() => onSelectWidget(null)}
      >
        {isUnmanaged && entry ? (
          <div className="viewport-empty">
            <div className="viewport-empty-title">{entry.id}</div>
            <p className="viewport-empty-hint">{t.screenUnmanagedNotice}</p>
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => onOpenJson(entry.filePath)}
            >
              <FileTextIcon size={12} />
              <span>{t.openJson}</span>
            </button>
          </div>
        ) : (
          <div className="screen-canvas-scroll">
            <div
              className="mc-gui-stage-box"
              style={{ width: canvasW, height: canvasH }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectWidget(null);
                stageRef.current?.focus({ preventScroll: true });
              }}
            >
              <canvas
                ref={panelCanvasRef}
                className="mc-gui-panel-canvas"
                style={{ width: canvasW, height: canvasH }}
              />

              {snapGrid && (
                <div
                  className="mc-gui-grid-overlay"
                  style={{
                    backgroundSize: `${zoom * 1}px ${zoom * 1}px, ${zoom * 1}px ${zoom * 1}px, ${zoom * 18}px ${zoom * 18}px, ${zoom * 18}px ${zoom * 18}px`,
                  }}
                  aria-hidden="true"
                />
              )}

              {draft.widgets.map((widget) => {
                const isSelected = widget.id === selectedWidgetId;
                const isDragging = dragState?.widgetId === widget.id;
                const style = {
                  left: widget.x * zoom,
                  top: widget.y * zoom,
                  width: widget.w * zoom,
                  height: widget.h * zoom,
                };

                return (
                  <div
                    key={widget.id}
                    className={`mc-widget mc-widget-${widget.type} ${isSelected ? 'is-selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
                    style={style}
                    onPointerDown={(e) => handleWidgetPointerDown(e, widget)}
                    onPointerMove={handleWidgetPointerMove}
                    onPointerUp={handleWidgetPointerUp}
                    onPointerCancel={handleWidgetPointerUp}
                    title={`${widget.id} (${widget.x}, ${widget.y})`}
                    role="button"
                    tabIndex={-1}
                    aria-label={`${widget.type} ${widget.id}`}
                    aria-pressed={isSelected}
                  >
                    {widget.type === 'slot' && (
                      <McSlotGraphic
                        zoom={zoom}
                        label={
                          widget.slotIndex !== null && widget.slotIndex !== undefined
                            ? String(widget.slotIndex)
                            : ''
                        }
                      />
                    )}

                    {widget.type === 'player_inventory' && (
                      <div className="mc-player-inv">
                        <div className="mc-player-inv-grid">
                          {Array.from({ length: 27 }).map((_, i) => (
                            <McSlotGraphic key={`m-${i}`} zoom={zoom} />
                          ))}
                        </div>
                        <div
                          className="mc-player-inv-hotbar"
                          style={{ marginTop: 4 * zoom }}
                        >
                          {Array.from({ length: 9 }).map((_, i) => (
                            <McSlotGraphic key={`h-${i}`} zoom={zoom} />
                          ))}
                        </div>
                      </div>
                    )}

                    {widget.type === 'button' && (
                      <div
                        className="mc-button"
                        style={{
                          borderWidth: zoom,
                          fontSize: Math.max(8, Math.round(7.5 * zoom)),
                          textShadow: `${Math.max(1, Math.floor(zoom * 0.6))}px ${Math.max(1, Math.floor(zoom * 0.6))}px 0 #3F3F3F`,
                        }}
                      >
                        <span className="mc-button-text">
                          {widget.label || widget.id}
                        </span>
                      </div>
                    )}

                    {widget.type === 'label' && (
                      <div
                        className="mc-label"
                        style={{
                          fontSize: Math.max(8, Math.round(7.5 * zoom)),
                          lineHeight: `${Math.max(10, widget.h * zoom)}px`,
                        }}
                      >
                        {widget.label || widget.id}
                      </div>
                    )}

                    {widget.type === 'progress' && (
                      <McProgressArrow w={widget.w} h={widget.h} />
                    )}

                    {isSelected && (
                      <div className="mc-selection-box" aria-hidden="true">
                        <span className="mc-handle tl" />
                        <span className="mc-handle tr" />
                        <span className="mc-handle bl" />
                        <span className="mc-handle br" />
                      </div>
                    )}
                  </div>
                );
              })}

              {activeDragWidget && (
                <div
                  className="mc-coord-badge"
                  style={{
                    left: activeDragWidget.x * zoom,
                    top: Math.max(-22, activeDragWidget.y * zoom - 22),
                  }}
                  aria-live="polite"
                >
                  ({activeDragWidget.x}, {activeDragWidget.y})
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Compact Status Strip */}
      <div className="viewport-texture-strip screen-status-strip">
        <div className="viewport-texture-strip-left">
          <span className="viewport-texture-label">{t.screenTextureReady}</span>
          {relativeTexturePath ? (
            <code className="inline-code">{relativeTexturePath}</code>
          ) : (
            <span className="viewport-toolbar-muted">256×256 RGBA</span>
          )}
        </div>
        <span className="viewport-orbit-hint">{t.screenCanvasHint}</span>
      </div>
    </section>
  );
}
