import { useEffect, useRef } from 'react';

// Rede de nós que se mexe devagar no fundo do login, no espírito do mapa da referência.
// Canvas para ficar leve; com "reduzir movimento" ligado, desenha um quadro parado.
const CORES = ['#3fcfa8', '#6f6bd8', '#5b8fc4', '#9a9ba6'];
const DISTANCIA = 150;

interface No { x: number; y: number; vx: number; vy: number; r: number; cor: string; fase: number }

export function RedeAnimada() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let nos: No[] = [];
    let largura = 0;
    let altura = 0;
    let quadro = 0;

    function ajustar() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      largura = canvas.clientWidth;
      altura = canvas.clientHeight;
      canvas.width = largura * dpr;
      canvas.height = altura * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const quantidade = Math.round(Math.min(46, (largura * altura) / 26000));
      nos = Array.from({ length: quantidade }, (_, i) => ({
        x: Math.random() * largura,
        y: Math.random() * altura,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        r: i % 7 === 0 ? 7 + Math.random() * 5 : 2.5 + Math.random() * 3,
        cor: CORES[i % CORES.length],
        fase: Math.random() * Math.PI * 2,
      }));
    }

    function desenhar(t: number) {
      ctx.clearRect(0, 0, largura, altura);
      for (const n of nos) {
        if (!parado) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -20 || n.x > largura + 20) n.vx *= -1;
          if (n.y < -20 || n.y > altura + 20) n.vy *= -1;
        }
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < nos.length; i++) {
        for (let j = i + 1; j < nos.length; j++) {
          const d = Math.hypot(nos[i].x - nos[j].x, nos[i].y - nos[j].y);
          if (d > DISTANCIA) continue;
          ctx.strokeStyle = `rgba(154, 155, 166, ${0.22 * (1 - d / DISTANCIA)})`;
          ctx.beginPath();
          ctx.moveTo(nos[i].x, nos[i].y);
          ctx.lineTo(nos[j].x, nos[j].y);
          ctx.stroke();
        }
      }
      for (const n of nos) {
        const pulso = parado ? 1 : 1 + 0.12 * Math.sin(t / 900 + n.fase);
        if (n.r > 6) {
          ctx.fillStyle = `${n.cor}22`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r * 2.4 * pulso, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `${n.cor}b0`;
        ctx.strokeStyle = '#050608';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * pulso, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (!parado) quadro = requestAnimationFrame(desenhar);
    }

    ajustar();
    quadro = requestAnimationFrame(desenhar);
    const aoRedimensionar = () => { ajustar(); if (parado) desenhar(0); };
    window.addEventListener('resize', aoRedimensionar);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener('resize', aoRedimensionar);
    };
  }, []);

  return <canvas ref={ref} className="login-rede" aria-hidden="true" />;
}
