/* ════════════════════════════════════════════════════════
   Таймер обратного отсчёта для модулей ДЭ
   Читает data-seconds из #timerWidget
   ════════════════════════════════════════════════════════ */
(function () {
  const widget = document.getElementById('timerWidget');
  if (!widget) return;

  /* ── Конфигурация ── */
  const TOTAL   = parseInt(widget.dataset.seconds, 10);  // всего секунд
  const LABEL   = widget.dataset.label || '';
  const CIRCUM  = 2 * Math.PI * 52;                      // r=52

  /* ── Элементы ── */
  const tDisplay     = document.getElementById('tDisplay');
  const tSub         = document.getElementById('tSub');
  const tRingFill    = document.getElementById('tRingFill');
  const tProgressFill= document.getElementById('tProgressFill');
  const tBtnStart    = document.getElementById('tBtnStart');
  const tBtnPause    = document.getElementById('tBtnPause');
  const tBtnReset    = document.getElementById('tBtnReset');
  const tLabelEl     = document.getElementById('tLabel');

  // Плавающий мини-таймер
  const floatEl      = document.getElementById('timerFloat');
  const tfDisplay    = document.getElementById('tfDisplay');
  const tfBtn        = document.getElementById('tfBtn');

  if (tLabelEl) tLabelEl.textContent = LABEL;

  /* ── Состояние ── */
  let remaining = TOTAL;
  let running   = false;
  let interval  = null;
  let done      = false;

  /* ── Инициализация кольца ── */
  if (tRingFill) {
    tRingFill.style.strokeDasharray  = CIRCUM;
    tRingFill.style.strokeDashoffset = 0;
  }

  /* ── Форматирование ── */
  function fmt(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  /* ── Обновление UI ── */
  function render() {
    const frac = remaining / TOTAL;          // 1 → 0
    const pct  = (frac * 100).toFixed(1);

    // Цифры
    const timeStr = fmt(remaining);
    if (tDisplay)      tDisplay.textContent = timeStr;
    if (tfDisplay)     tfDisplay.textContent = timeStr;

    // SVG кольцо
    if (tRingFill) {
      const offset = CIRCUM * (1 - frac);
      tRingFill.style.strokeDashoffset = offset;

      // Цвет кольца
      let color = '#43A047';           // зелёный
      if (frac <= 0.25) color = '#E53935';   // красный
      else if (frac <= 0.5) color = '#FB8C00'; // оранжевый
      tRingFill.style.stroke = color;
      if (tProgressFill) tProgressFill.style.background = color;
      if (floatEl) floatEl.style.borderColor = color;
      if (tfDisplay) tfDisplay.style.color = color;
    }

    // Линейный прогресс
    if (tProgressFill) tProgressFill.style.width = (frac * 100) + '%';

    // Подпись
    if (tSub) {
      if (!running && !done && remaining === TOTAL) tSub.textContent = 'готов';
      else if (running) tSub.textContent = 'идёт';
      else if (!running && remaining < TOTAL && !done) tSub.textContent = 'пауза';
      else if (done) tSub.textContent = 'время!';
    }

    // Кнопка плавающего таймера
    if (tfBtn) tfBtn.textContent = running ? '⏸' : (done ? '↺' : '▶');

    // Пульс при малом остатке
    if (tDisplay) {
      tDisplay.classList.toggle('timer-pulse', frac <= 0.1 && running);
    }

    // Метки достижений
    updateMilestones(frac);
  }

  function updateMilestones(frac) {
    const m50 = document.getElementById('ms50');
    const m25 = document.getElementById('ms25');
    const m0  = document.getElementById('ms0');
    if (m50) m50.classList.toggle('ms-reached', frac <= 0.5);
    if (m25) m25.classList.toggle('ms-reached', frac <= 0.25);
    if (m0)  m0.classList.toggle('ms-reached',  frac <= 0);
  }

  /* ── Сигнал (Web Audio API) ── */
  function beep(freq, dur, vol) {
    try {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)();
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.value     = vol || 0.4;
      osc.start();
      osc.stop(ctx.currentTime + dur);
      setTimeout(() => ctx.close(), (dur + 0.5) * 1000);
    } catch (e) { /* нет поддержки AudioContext */ }
  }

  function playDone() {
    beep(880, 0.15, 0.4);
    setTimeout(() => beep(880, 0.15, 0.4), 200);
    setTimeout(() => beep(1100, 0.4, 0.5), 450);
  }

  function playWarning() { beep(660, 0.2, 0.3); }

  /* ── Логика тика ── */
  let warned25 = false;
  let warned50 = false;

  function tick() {
    if (remaining <= 0) {
      finish();
      return;
    }
    remaining--;

    const frac = remaining / TOTAL;
    if (!warned50 && frac <= 0.5) {
      warned50 = true;
      playWarning();
      showBanner('Осталось половина времени (' + fmt(remaining) + ')', 'orange');
    }
    if (!warned25 && frac <= 0.25) {
      warned25 = true;
      playWarning();
      showBanner('Внимание! Осталось 25% времени (' + fmt(remaining) + ')', 'red');
    }

    render();
  }

  function finish() {
    clearInterval(interval);
    interval = null;
    running  = false;
    done     = true;
    remaining = 0;
    render();
    playDone();
    showBanner('⏰ Время вышло!', 'done');
    tBtnStart.disabled = true;
    tBtnPause.disabled = true;
    widget.classList.add('timer-done');
  }

  /* ── Баннер уведомлений ── */
  function showBanner(text, type) {
    const banner = document.getElementById('tBanner');
    if (!banner) return;
    banner.textContent = text;
    banner.className = 'timer-banner timer-banner-' + type;
    banner.style.display = 'block';
    // Убрать через 5 сек (кроме done)
    if (type !== 'done') {
      setTimeout(() => { banner.style.display = 'none'; }, 5000);
    }
  }

  /* ── Кнопки ── */
  function startTimer() {
    if (done) return;
    running = true;
    tBtnStart.disabled = true;
    tBtnPause.disabled = false;
    widget.classList.add('timer-running');
    widget.classList.remove('timer-paused');
    interval = setInterval(tick, 1000);
    render();
  }

  function pauseTimer() {
    if (!running) return;
    running = false;
    clearInterval(interval);
    interval = null;
    tBtnStart.disabled = false;
    tBtnPause.disabled = true;
    widget.classList.remove('timer-running');
    widget.classList.add('timer-paused');
    render();
  }

  function resetTimer() {
    clearInterval(interval);
    interval  = null;
    running   = false;
    done      = false;
    remaining = TOTAL;
    warned25  = false;
    warned50  = false;
    tBtnStart.disabled = false;
    tBtnPause.disabled = true;
    widget.classList.remove('timer-running','timer-paused','timer-done');
    const banner = document.getElementById('tBanner');
    if (banner) banner.style.display = 'none';
    render();
  }

  // Привязки кнопок главного виджета
  if (tBtnStart) tBtnStart.addEventListener('click', startTimer);
  if (tBtnPause) tBtnPause.addEventListener('click', pauseTimer);
  if (tBtnReset) tBtnReset.addEventListener('click', resetTimer);

  // Плавающая кнопка
  if (tfBtn) {
    tfBtn.addEventListener('click', () => {
      if (done)    { resetTimer(); }
      else if (running) { pauseTimer(); }
      else         { startTimer(); }
    });
  }

  /* ── Плавающий мини-таймер ── */
  if (floatEl && widget) {
    const observer = new IntersectionObserver(entries => {
      // Если основной виджет не виден — показываем плавающий
      floatEl.style.display = entries[0].isIntersecting ? 'none' : 'flex';
    }, { threshold: 0.1 });
    observer.observe(widget);
  }

  /* ── Первичный рендер ── */
  render();

})();
