document.documentElement.classList.add('js');
/* Pause motion, remembered for this tab: set before the first paint so the intro does not play */
try { if (sessionStorage.getItem('pv-motion') === 'paused') document.documentElement.classList.add('paused'); } catch (e) { /* storage off */ }
