/* DVH Crash Downloads — motion + form */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const gsap = window.gsap;
  const ST = window.ScrollTrigger;
  const animate = !!gsap && !!ST && !reduce;
  if (gsap && ST) gsap.registerPlugin(ST);

  /* ---------- 1. WebGL background: drifting contour field ---------- */
  const mouse = { x: 0.7, y: 0.6, tx: 0.7, ty: 0.6 };
  (function background() {
    const canvas = $('#bg');
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    const deriv = gl.getExtension('OES_standard_derivatives');
    const frag = `${deriv ? '#extension GL_OES_standard_derivatives : enable\n' : ''}
precision highp float;
uniform vec2 u_res; uniform float u_time; uniform vec2 u_mouse; uniform float u_scroll;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(11.3,7.7);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/u_res;
  vec2 c=(gl_FragCoord.xy-.5*u_res)/u_res.y;
  vec2 p=c; p.y-=u_scroll*.32;
  float t=u_time*.035;
  vec2 q=vec2(fbm(p*1.2+t),fbm(p*1.2-t+4.));
  float n=fbm(p*1.4+q*1.3+vec2(t*.6,-t*.4));
  float v=n*11.;
  float band=abs(fract(v)-.5);
  ${deriv ? 'float w=fwidth(v); float line=(1.-smoothstep(w*.35,w*1.2,band))*smoothstep(.45,.12,w);' : 'float line=smoothstep(.06,.0,band);'}
  vec2 m=(u_mouse-.5)*vec2(u_res.x/u_res.y,1.);
  float md=length(c-m);
  float glow=exp(-md*md*4.5);
  vec3 night=vec3(.063,.098,.118), deep=vec3(.035,.058,.072), teal=vec3(.451,.882,.776);
  vec3 col=mix(deep,night,smoothstep(0.,1.,uv.y+n*.4));
  col+=teal*.06*smoothstep(.4,.85,n);
  col+=teal*line*(.07+.26*glow+.1*smoothstep(.5,.8,n));
  col+=teal*glow*.045;
  float vig=smoothstep(1.3,.25,length(uv-.5)*1.4);
  col*=mix(.55,1.,vig);
  gl_FragColor=vec4(col,1.);
}`;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = compile(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}');
    const fs = compile(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uRes = U('u_res'), uTime = U('u_time'), uMouse = U('u_mouse'), uScroll = U('u_scroll');
    const resize = () => {
      const s = Math.min(devicePixelRatio || 1, 1.5) * 0.8;
      canvas.width = Math.round(innerWidth * s); canvas.height = Math.round(innerHeight * s);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };
    resize(); addEventListener('resize', resize);
    const t0 = performance.now();
    const frame = now => {
      mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uScroll, scrollY / innerHeight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduce) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  })();
  addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth; mouse.ty = 1 - e.clientY / innerHeight; }, { passive: true });

  /* ---------- 2. Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new window.Lenis({ duration: 1.15, smoothWheel: true });
    if (gsap && ST) {
      lenis.on('scroll', ST.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const scrollToEl = (target, immediate) => {
    const top = target.id === 'top';
    if (lenis) lenis.scrollTo(top ? 0 : target, { offset: top ? 0 : -84, duration: 1.4, immediate });
    else top ? scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }) : target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ---------- 3. Nav, progress, menu ---------- */
  const nav = $('#top-nav'), bar = $('#progress-bar'), burger = $('#burger'), menu = $('#menu');
  let lastY = 0;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 40);
    nav.classList.toggle('hide', y > 700 && y > lastY && menu.hidden);
    lastY = y;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const setMenu = open => {
    menu.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open && animate) gsap.from('#menu nav > *', { y: 30, opacity: 0, duration: .6, ease: 'power3.out', stagger: .04 });
  };
  burger.addEventListener('click', () => setMenu(menu.hidden));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); burger.focus(); } });
  addEventListener('resize', () => { if (innerWidth > 1100 && !menu.hidden) setMenu(false); });

  const links = $$('.nav-links a');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(a => { const t = $(a.getAttribute('href')); if (t) io.observe(t); });
  }

  /* anchors + service preselect */
  const service = $('#download-type'), statusEl = $('#form-status');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    if (a.dataset.service) { service.value = a.dataset.service; statusEl.textContent = ''; }
    if (!menu.hidden) setMenu(false);
    scrollToEl(target);
    history.replaceState(null, '', a.getAttribute('href'));
  });

  /* ---------- 4. Pointer effects ---------- */
  if (finePointer && !reduce) {
    const cur = $('#cursor');
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; cur.classList.add('on'); }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('on'));
    document.addEventListener('pointerover', e => cur.classList.toggle('hover', !!e.target.closest('a,button,summary,select,.card')));
    const loop = () => { cx += (tx - cx) * .2; cy += (ty - cy) * .2; cur.style.transform = `translate3d(${cx}px,${cy}px,0)`; requestAnimationFrame(loop); };
    loop();

    $$('.spot').forEach(el => el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px');
    }));

    if (gsap) {
      $$('.magnetic').forEach(el => {
        el.addEventListener('pointermove', e => {
          const r = el.getBoundingClientRect();
          gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * .22, y: (e.clientY - r.top - r.height / 2) * .32, duration: .4, ease: 'power3.out' });
        });
        el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' }));
      });
      const hv = $('#hero-visual'), frame = $('.frame', hv), chip = $('.rate-chip', hv);
      hv.addEventListener('pointermove', e => {
        const r = hv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        gsap.to(frame, { rotateY: px * 9, rotateX: -py * 7, duration: .8, ease: 'power3.out' });
        gsap.to(chip, { x: px * -26, y: py * -18, duration: .8, ease: 'power3.out' });
      });
      hv.addEventListener('pointerleave', () => { gsap.to(frame, { rotateY: 0, rotateX: 0, duration: 1.2, ease: 'power3.out' }); gsap.to(chip, { x: 0, y: 0, duration: 1.2, ease: 'power3.out' }); });
    }
  }

  /* ---------- 5. Scroll choreography ---------- */
  const loader = $('#loader');
  const scope = $('#scope');
  const finds = $$('.find');

  if (!animate) {
    loader.remove();
    finds.forEach(f => f.classList.add('on'));
  } else {
    // headings: split into masked words
    $$('[data-split]').forEach(h => {
      h.setAttribute('aria-label', h.textContent.trim());
      h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(' ');
      const inner = $$('.w > span', h);
      gsap.set(inner, { yPercent: 115 });
      ST.create({ trigger: h, start: 'top 88%', once: true, onEnter: () => gsap.to(inner, { yPercent: 0, duration: 1, ease: 'power4.out', stagger: .055 }) });
    });

    gsap.set('[data-reveal]', { opacity: 0, y: 38 });
    ST.batch('[data-reveal]', { start: 'top 90%', once: true, onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .09, overwrite: true }) });

    // hero intro (plays after loader)
    gsap.set('.display .line > span', { yPercent: 112 });
    gsap.set('.hero .eyebrow, .hero-fade', { opacity: 0, y: 26 });
    gsap.set('.frame', { clipPath: 'inset(100% 0% 0% 0% round 22px)' });
    gsap.set('.frame img', { scale: 1.3 });
    gsap.set('.rate-chip', { opacity: 0, y: 40 });
    gsap.set('#top-nav', { yPercent: -120 });
    gsap.set('.scroll-cue', { opacity: 0 });

    const intro = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } })
      .to('#top-nav', { yPercent: 0, duration: 1, clearProps: 'transform' }, 0)
      .to('.hero .eyebrow', { opacity: 1, y: 0, duration: .8 }, .1)
      .to('.display .line > span', { yPercent: 0, duration: 1.3, stagger: .12 }, .15)
      .to('.frame', { clipPath: 'inset(0% 0% 0% 0% round 22px)', duration: 1.5, ease: 'power3.inOut' }, .1)
      .to('.frame img', { scale: 1, duration: 2, ease: 'power3.out' }, .1)
      .to('.hero-fade', { opacity: 1, y: 0, duration: 1, stagger: .1 }, .55)
      .to('.rate-chip', { opacity: 1, y: 0, duration: 1 }, 1)
      .to('.scroll-cue', { opacity: 1, duration: 1 }, 1.4);

    const count = { v: 0 }, countEl = $('#loader-count');
    if (lenis) lenis.stop();
    gsap.timeline({ onComplete: () => { loader.remove(); if (lenis) lenis.start(); ST.refresh(); } })
      .to('.loader-trace path', { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' }, 0)
      .to(count, { v: 100, duration: 1.3, ease: 'power2.inOut', onUpdate: () => { countEl.textContent = String(Math.round(count.v)).padStart(3, '0'); } }, 0)
      .to('.loader-inner', { opacity: 0, y: -20, duration: .4, ease: 'power2.in' }, 1.4)
      .to(loader, { yPercent: -100, duration: .9, ease: 'power4.inOut' }, 1.6)
      .add(() => intro.play(), 1.85);

    // parallax
    gsap.to('.frame img', { yPercent: -9, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    $$('[data-parallax]').forEach(img => gsap.fromTo(img, { yPercent: -14 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
    gsap.to('.hero-copy', { yPercent: -8, opacity: .25, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'center top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.foot-word', { yPercent: 30 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.to('.marquee-track', { xPercent: -6, ease: 'none', scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: true } });

    // EDR trace draws itself
    gsap.set('.tr-speed, .tr-input, .tr-delta', { strokeDashoffset: 1 });
    gsap.set('.tr-brake', { scaleX: 0 });
    gsap.set('.tr-event, .tr-belt, .scope .lbl', { autoAlpha: 0 });
    gsap.timeline({ scrollTrigger: { trigger: scope, start: 'top 78%', once: true }, defaults: { ease: 'power2.inOut' } })
      .to('.tr-speed', { strokeDashoffset: 0, duration: 1.8 }, 0)
      .to('.tr-input', { strokeDashoffset: 0, duration: 1.6 }, .1)
      .to('.l-speed, .l-input', { autoAlpha: 1, duration: .5 }, .3)
      .to('.tr-brake', { scaleX: 1, duration: .7 }, 1.1)
      .to('.l-brake', { autoAlpha: 1, duration: .4 }, 1.2)
      .to('.tr-event, .l-event', { autoAlpha: 1, duration: .4 }, 1.7)
      .to('.tr-delta', { strokeDashoffset: 0, duration: .9, ease: 'power3.out' }, 1.8)
      .to('.tr-belt, .l-belt', { autoAlpha: 1, duration: .5 }, 2.3)
      .add(() => gsap.set('.tr-event, .tr-belt, .scope .lbl', { clearProps: 'opacity,visibility' }));

    // EDR list drives the trace highlight (desktop only, where the trace is sticky)
    gsap.matchMedia().add('(min-width: 901px)', () => {
      const triggers = finds.map(f => ST.create({
        trigger: f, start: 'top 62%', end: 'bottom 62%',
        onToggle: self => {
          f.classList.toggle('on', self.isActive);
          if (self.isActive) scope.dataset.active = f.dataset.find;
          else if (scope.dataset.active === f.dataset.find) delete scope.dataset.active;
        }
      }));
      return () => { triggers.forEach(t => t.kill()); delete scope.dataset.active; finds.forEach(f => f.classList.remove('on')); };
    });

    // pricing count-up
    const price = $('#price-num'), pv = { v: 0 };
    price.textContent = '0';
    ST.create({ trigger: '.pricing', start: 'top 65%', once: true, onEnter: () => gsap.to(pv, { v: +price.dataset.count, duration: 1.8, ease: 'power3.out', onUpdate: () => { price.textContent = Math.round(pv.v); } }) });
    gsap.from('.price', { xPercent: -8, ease: 'none', scrollTrigger: { trigger: '.pricing', start: 'top bottom', end: 'center center', scrub: true } });

    // process rail
    gsap.fromTo('.rail i', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#steps', start: 'top 82%', end: 'top 35%', scrub: true } });

    addEventListener('load', () => ST.refresh());
    $$('details').forEach(d => d.addEventListener('toggle', () => ST.refresh()));
  }

  /* ---------- 6. Assignment form (same contract as the live site) ---------- */
  const form = $('#assignment'), submit = form.querySelector('[type=submit]'), label = $('#submit-label');
  const isLiveHost = /(^|\.)dvhcrashdownloads\.com$/.test(location.hostname);
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  let submissionId = newId();
  const showError = msg => { statusEl.classList.add('status-error'); statusEl.textContent = msg; };

  form.addEventListener('input', () => { if (!submit.disabled) submissionId = newId(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (submit.disabled) return;
    statusEl.textContent = ''; statusEl.classList.remove('status-error');
    if (!isLiveHost) {
      showError('Preview build: this form is not connected, so nothing was sent. To submit an assignment, email assignments@dvhcrashdownloads.com.');
      return;
    }
    submit.disabled = true; label.textContent = 'Submitting…';
    const fields = Object.fromEntries(new FormData(form));
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...fields, id: submissionId }) });
      const body = await res.json();
      if (!res.ok || !body.reference) { showError(body.error || 'We could not submit your case. Please try again.'); return; }
      statusEl.textContent = 'Case received. Your reference is ' + body.reference + '.';
      form.reset(); submissionId = newId();
    } catch {
      showError('We could not confirm your submission. Please try again or email assignments@dvhcrashdownloads.com.');
    } finally {
      submit.disabled = false; label.textContent = 'Submit case'; statusEl.focus();
    }
  });
})();
