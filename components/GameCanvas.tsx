
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, VISIBLE_SEGMENTS, POINTS_PER_LEVEL, STAMINA_DECREASE_BASE, STAMINA_RECOVERY } from '../constants';
import { GameState, GameStatus, LogSegment, Side } from '../types';
import { audioManager } from '../services/AudioManager';

const SEGMENT_HEIGHT = 30;
const LOG_WIDTH = 42;
const PLAYER_X_OFFSET = 65;
const BRANCH_WIDTH = 48;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const requestRef = useRef<number>(0);

  const [gameState, setGameState] = useState<GameState>({
    status: GameStatus.START,
    score: 0,
    level: 1,
    combo: 0,
    maxCombo: 0,
    stamina: 100,
    playerSide: 'right',
    segments: [],
    lastStrikeTime: 0,
    isKicking: false
  });

  // Track state in ref for input handlers to avoid stale closures in event listeners
  const stateRef = useRef(gameState);
  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  const getNextBranchSide = (currentSegments: LogSegment[]): Side | null => {
    if (currentSegments.length === 0) return null;

    let lastBranchSide: Side | null = null;
    let emptyAtTopCount = 0;
    let consecutiveOnSide = 0;

    for (let i = currentSegments.length - 1; i >= 0; i--) {
      if (currentSegments[i].branchSide) {
        lastBranchSide = currentSegments[i].branchSide;
        for (let j = i; j >= 0; j--) {
          if (currentSegments[j].branchSide === lastBranchSide) consecutiveOnSide++;
          else if (currentSegments[j].branchSide !== null) break;
        }
        break;
      }
      emptyAtTopCount++;
    }

    // Force a branch if the tree is too empty (prevents safe zones)
    if (emptyAtTopCount >= 2) {
      if (consecutiveOnSide >= 3 || !lastBranchSide) {
        return lastBranchSide === 'left' ? 'right' : 'left';
      }
      return lastBranchSide;
    }

    // Randomly continue current side or leave empty
    if (Math.random() < 0.5) {
      if (lastBranchSide && emptyAtTopCount === 0) {
        return lastBranchSide;
      }
    }

    return null;
  };

  const generateSegments = (count: number, startEmpty = false): LogSegment[] => {
    const newSegments: LogSegment[] = [];
    for (let i = 0; i < count; i++) {
      if (startEmpty && i < 3) {
        newSegments.push({ id: Math.random(), branchSide: null });
      } else {
        const side = getNextBranchSide(newSegments);
        newSegments.push({ id: Math.random(), branchSide: side });
      }
    }
    return newSegments;
  };

  const spawnParticles = (x: number, y: number, side: Side) => {
    const count = 8;
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x,
        y,
        vx: (side === 'left' ? 1 : -1) * (Math.random() * 4 + 2),
        vy: Math.random() * -4 - 2,
        life: 1.0,
        color: i % 2 === 0 ? PALETTE.LOG_LIGHT : PALETTE.LOG_DARK
      });
    }
  };

  const initGame = useCallback(() => {
    audioManager.init();
    setGameState({
      status: GameStatus.PLAYING,
      score: 0,
      level: 1,
      combo: 0,
      maxCombo: 0,
      stamina: 100,
      playerSide: 'right',
      segments: generateSegments(VISIBLE_SEGMENTS + 4, true),
      lastStrikeTime: Date.now(),
      isKicking: false
    });
  }, []);

  const handleGameOver = useCallback(() => {
    audioManager.playGameOver();
    setGameState(prev => ({ ...prev, status: GameStatus.GAME_OVER }));
  }, []);

  const strike = useCallback((side: Side) => {
    setGameState(prev => {
      if (prev.status !== GameStatus.PLAYING) return prev;

      // Collision Check 1: Is there a branch at head/body level on the side we are moving to?
      if (prev.segments[0].branchSide === side || prev.segments[1].branchSide === side) {
        setTimeout(handleGameOver, 0);
        return { ...prev, playerSide: side };
      }

      const newScore = prev.score + 1;
      const newCombo = prev.combo + 1;
      const newLevel = Math.floor(newScore / POINTS_PER_LEVEL) + 1;

      if (newLevel > prev.level) {
        audioManager.playLevelUp();
      }

      audioManager.playStrike(newCombo);
      audioManager.playWhoosh();
      audioManager.setCombo(newCombo);

      const logX = CANVAS_WIDTH / 2;
      spawnParticles(logX, CANVAS_HEIGHT - 60, side);

      const nextSide = getNextBranchSide(prev.segments);
      const newSegments: LogSegment[] = [...prev.segments.slice(1), {
        id: Math.random(),
        branchSide: nextSide
      }];

      // Collision Check 2: Did a branch just drop onto the player's head?
      if (newSegments[0].branchSide === side || newSegments[1].branchSide === side) {
        setTimeout(handleGameOver, 0);
      }

      return {
        ...prev,
        score: newScore,
        level: newLevel,
        combo: newCombo,
        maxCombo: Math.max(prev.maxCombo, newCombo),
        stamina: Math.min(100, prev.stamina + STAMINA_RECOVERY),
        playerSide: side,
        segments: newSegments,
        isKicking: true,
        lastStrikeTime: Date.now()
      };
    });

    setTimeout(() => {
      setGameState(prev => ({ ...prev, isKicking: false }));
    }, 80);
  }, [handleGameOver]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { status, playerSide } = stateRef.current;

      if (status !== GameStatus.PLAYING) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          initGame();
        }
        return;
      }

      // Stop browser from scrolling when playing
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === 'ArrowLeft') strike('left');
      else if (e.key === 'ArrowRight') strike('right');
      else if (e.key === ' ') strike(playerSide); // Space punches current side
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [initGame, strike]);

  useEffect(() => {
    if (gameState.status !== GameStatus.PLAYING) return;
    const interval = setInterval(() => {
      setGameState(prev => {
        const drain = STAMINA_DECREASE_BASE * (1 + (prev.level - 1) * 0.4);
        const newStamina = prev.stamina - drain;
        if (newStamina <= 0) {
          setTimeout(handleGameOver, 0);
          return { ...prev, stamina: 0 };
        }
        return { ...prev, stamina: newStamina };
      });
    }, 50);
    return () => clearInterval(interval);
  }, [gameState.status, gameState.level, handleGameOver]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    particlesRef.current.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.4;
      p.life -= 0.05;
    });
    particlesRef.current = particlesRef.current.filter(p => p.life > 0);

    const bgColors = [PALETTE.SKY, '#ff8c00', '#483d8b', '#2f4f4f'];
    const mountainColors = [PALETTE.MOUNTAIN, '#5c4033', '#191970', '#000000'];
    const currentBg = bgColors[(gameState.level - 1) % bgColors.length];
    const currentMt = mountainColors[(gameState.level - 1) % mountainColors.length];

    ctx.fillStyle = currentBg;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = currentMt;
    ctx.beginPath();
    ctx.moveTo(0, 160);
    ctx.lineTo(60, 90);
    ctx.lineTo(120, 160);
    ctx.lineTo(200, 50);
    ctx.lineTo(320, 160);
    ctx.lineTo(320, 200);
    ctx.lineTo(0, 200);
    ctx.fill();

    ctx.fillStyle = '#4e342e';
    ctx.fillRect(0, 160, CANVAS_WIDTH, 40);
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(0, 160, CANVAS_WIDTH, 4);

    ctx.fillStyle = '#212121';
    ctx.fillRect(20, 0, 10, 160);
    ctx.fillRect(290, 0, 10, 160);

    const logX = CANVAS_WIDTH / 2 - LOG_WIDTH / 2;
    gameState.segments.forEach((seg, i) => {
      const y = CANVAS_HEIGHT - 40 - (i + 1) * SEGMENT_HEIGHT;
      if (y < -SEGMENT_HEIGHT) return;

      if (seg.branchSide) {
        ctx.fillStyle = PALETTE.BRANCH;
        const branchY = y + 8;
        if (seg.branchSide === 'left') {
          ctx.fillRect(logX - BRANCH_WIDTH, branchY, BRANCH_WIDTH, 10);
          ctx.fillStyle = '#5d4037';
          ctx.fillRect(logX - BRANCH_WIDTH, branchY, BRANCH_WIDTH, 2);
        } else {
          ctx.fillRect(logX + LOG_WIDTH, branchY, BRANCH_WIDTH, 10);
          ctx.fillStyle = '#5d4037';
          ctx.fillRect(logX + LOG_WIDTH, branchY, BRANCH_WIDTH, 2);
        }
      }

      ctx.fillStyle = (i % 2 === 0) ? PALETTE.LOG_DARK : PALETTE.LOG_LIGHT;
      ctx.fillRect(logX, y, LOG_WIDTH, SEGMENT_HEIGHT);

      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(logX + 5, y, 2, SEGMENT_HEIGHT);
      ctx.fillRect(logX + 35, y, 2, SEGMENT_HEIGHT);

      ctx.strokeStyle = '#2d1e0a';
      ctx.lineWidth = 1;
      ctx.strokeRect(logX, y, LOG_WIDTH, SEGMENT_HEIGHT);
    });

    particlesRef.current.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.fillRect(p.x, p.y, 3, 3);
    });
    ctx.globalAlpha = 1.0;

    const isLeft = gameState.playerSide === 'left';
    const pX = isLeft ? logX - PLAYER_X_OFFSET : logX + LOG_WIDTH + 15;
    const pY = CANVAS_HEIGHT - 75;

    ctx.fillStyle = PALETTE.SKIN;
    ctx.fillRect(pX + 15, pY, 12, 12);
    ctx.fillStyle = '#fff';
    ctx.fillRect(pX + 15, pY + 3, 12, 3);
    ctx.fillStyle = '#000';
    ctx.fillRect(isLeft ? pX + 23 : pX + 17, pY + 7, 2, 2);

    ctx.fillStyle = PALETTE.GI_RED;
    ctx.fillRect(pX + 10, pY + 12, 22, 18);
    ctx.fillStyle = PALETTE.GI_BLACK;
    ctx.fillRect(pX + 10, pY + 24, 22, 3);

    ctx.fillStyle = PALETTE.GI_RED;
    ctx.fillRect(pX + 10, pY + 30, 8, 10);
    ctx.fillRect(pX + 24, pY + 30, 8, 10);

    ctx.fillStyle = PALETTE.SKIN;
    if (gameState.isKicking) {
      if (isLeft) {
        ctx.fillRect(pX + 32, pY + 15, 25, 8);
      } else {
        ctx.fillRect(pX - 15, pY + 15, 25, 8);
      }
    } else {
      ctx.fillRect(isLeft ? pX + 28 : pX + 6, pY + 18, 8, 6);
    }

    ctx.font = '8px "Press Start 2P"';
    ctx.fillStyle = PALETTE.UI_TEXT;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 2;
    ctx.fillText(`SCORE: ${gameState.score.toString().padStart(5, '0')}`, 10, 20);
    ctx.fillText(`LVL: ${gameState.level}`, 10, 35);

    if (gameState.combo > 5) {
      ctx.fillStyle = '#ff3d00';
      ctx.fillText(`COMBO x${gameState.combo}`, 10, 50);
    }
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#333';
    ctx.fillRect(CANVAS_WIDTH - 110, 12, 100, 12);
    const staminaColor = gameState.stamina > 60 ? '#4caf50' : (gameState.stamina > 30 ? '#ffeb3b' : '#f44336');
    ctx.fillStyle = staminaColor;
    ctx.fillRect(CANVAS_WIDTH - 108, 14, (gameState.stamina / 100) * 96, 8);

    if (gameState.status === GameStatus.START) {
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = PALETTE.UI_TEXT;
      ctx.textAlign = 'center';
      ctx.font = '12px "Press Start 2P"';
      ctx.fillText('BANG HAN LUNG', CANVAS_WIDTH / 2, 60);
      ctx.font = '8px "Press Start 2P"';
      ctx.fillText('SUMATRA TIMBER TRIAL', CANVAS_WIDTH / 2, 80);
      ctx.fillStyle = '#fff';
      ctx.font = '6px "Press Start 2P"';
      ctx.fillText('ARROWS: MOVE | SPACE: PUNCH', CANVAS_WIDTH / 2, 120);
      ctx.fillText('CLICK SIDES TO TRAIN', CANVAS_WIDTH / 2, 140);
      ctx.textAlign = 'start';
    } else if (gameState.status === GameStatus.GAME_OVER) {
      ctx.fillStyle = 'rgba(0,0,0,0.9)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.fillStyle = '#f44336';
      ctx.textAlign = 'center';
      ctx.font = '14px "Press Start 2P"';
      ctx.fillText('FATALITY', CANVAS_WIDTH / 2, 70);
      ctx.fillStyle = '#fff';
      ctx.font = '8px "Press Start 2P"';
      ctx.fillText(`SCORE: ${gameState.score}`, CANVAS_WIDTH / 2, 100);
      ctx.fillText(`MAX COMBO: ${gameState.maxCombo}`, CANVAS_WIDTH / 2, 115);
      ctx.font = '6px "Press Start 2P"';
      ctx.fillText('PRESS ANY KEY TO RETRY', CANVAS_WIDTH / 2, 150);
      ctx.textAlign = 'start';
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    for (let i = 0; i < CANVAS_HEIGHT; i += 2) {
      ctx.fillRect(0, i, CANVAS_WIDTH, 1);
    }

    requestRef.current = requestAnimationFrame(draw);
  }, [gameState]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(requestRef.current);
  }, [draw]);

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-black p-4 select-none">
      <div className="relative border-4 border-stone-800 rounded-sm shadow-2xl overflow-hidden bg-black max-w-full">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="w-full h-auto cursor-crosshair block"
          style={{ width: 'min(90vw, 800px)', height: 'auto', imageRendering: 'pixelated' }}
        />

        {/* Interaction Overlays */}
        <div className="absolute inset-0 flex">
          <div
            className="w-1/2 h-full cursor-pointer"
            onMouseDown={(e) => {
              e.preventDefault();
              if (stateRef.current.status === GameStatus.PLAYING) {
                strike('left');
              } else {
                initGame();
              }
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              if (stateRef.current.status === GameStatus.PLAYING) {
                strike('left');
              } else {
                initGame();
              }
            }}
          />
          <div
            className="w-1/2 h-full cursor-pointer"
            onMouseDown={(e) => {
              e.preventDefault();
              if (stateRef.current.status === GameStatus.PLAYING) {
                strike('right');
              } else {
                initGame();
              }
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              if (stateRef.current.status === GameStatus.PLAYING) {
                strike('right');
              } else {
                initGame();
              }
            }}
          />
        </div>
      </div>

      <div className="mt-4 text-stone-600 text-[10px] text-center max-w-md uppercase">
        <p className="animate-pulse">ARROWS: MOVE/STRIKE | SPACE/CLICK: PUNCH</p>
      </div>
    </div>
  );
};

export default GameCanvas;
