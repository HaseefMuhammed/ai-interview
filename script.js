// script.js — UI polish and micro-interactions
document.addEventListener('DOMContentLoaded', () => {
	// Theme toggle (non-destructive)
	const darkBtn = document.getElementById('darkModeBtn');
	if (darkBtn) {
		darkBtn.addEventListener('click', () => {
			document.documentElement.classList.toggle('light-theme');
			darkBtn.classList.toggle('active');
		});
	}

	// Typewriter helper for status badge initial flourish
	const status = document.getElementById('statusBadge');
	if (status) {
		const text = status.textContent.trim();
		status.textContent = '';
		let i = 0;
		const t = setInterval(() => {
			status.textContent += text[i++] || '';
			if (i > text.length) clearInterval(t);
		}, 50);
	}

	// Reveal on scroll
	const observer = new IntersectionObserver((entries) => {
		entries.forEach(e => {
			if (e.isIntersecting) e.target.classList.add('visible');
		});
	}, { threshold: 0.12 });
	document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

	// Ripple effect on buttons
	document.querySelectorAll('button').forEach(btn => {
		btn.classList.add('ripple-effect');
		btn.addEventListener('click', function (e) {
			const rect = this.getBoundingClientRect();
			const ripple = document.createElement('span');
			const size = Math.max(rect.width, rect.height) * 1.2;
			ripple.style.width = ripple.style.height = size + 'px';
			ripple.style.left = (e.clientX - rect.left - size/2) + 'px';
			ripple.style.top = (e.clientY - rect.top - size/2) + 'px';
			ripple.className = 'btn-ripple';
			this.appendChild(ripple);
			setTimeout(() => ripple.remove(), 600);
		});
	});

	// Blob parallax subtle follow on mousemove within video area
	const blobWrap = document.querySelector('.decor-blobs');
	if (blobWrap) {
		blobWrap.addEventListener('mousemove', (ev) => {
			const { width, height, left, top } = blobWrap.getBoundingClientRect();
			const relX = (ev.clientX - left) / width - 0.5;
			const relY = (ev.clientY - top) / height - 0.5;
			blobWrap.querySelectorAll('.blob').forEach((b, i) => {
				const mul = 6 + i * 3;
				b.style.transform = `translate3d(${relX * mul}px, ${relY * mul}px, 0)`;
			});
		});
	}

	// Confetti when result modal shows
	const resultModal = document.getElementById('resultModal');
	if (resultModal) {
		resultModal.addEventListener('show.bs.modal', () => {
			launchConfetti(resultModal.querySelector('.modal-body') || document.body);
		});
	}
});

// Minimal confetti (DOM + CSS animation)
function launchConfetti(container, count = 40) {
	const parent = container || document.body;
	const conf = document.createElement('div');
	conf.className = 'confetti-wrap';
	conf.style.position = 'absolute';
	conf.style.inset = '0';
	conf.style.pointerEvents = 'none';
	parent.appendChild(conf);

	for (let i=0;i<count;i++){
		const c = document.createElement('span');
		c.className = 'confetti';
		const size = Math.random() * 8 + 6;
		c.style.width = c.style.height = size + 'px';
		c.style.background = ['#F59E0B','#F97316','#06B6D4','#7C3AED'][Math.floor(Math.random()*4)];
		c.style.left = Math.random()*100 + '%';
		c.style.top = Math.random()*20 + '%';
		c.style.opacity = String(0.85 + Math.random()*0.15);
		conf.appendChild(c);
	}

	// remove after animation
	setTimeout(()=>{ conf.remove(); }, 2500);
}

/* Small CSS inserted dynamically for button ripple and confetti so we don't require manual CSS edits */
(function injectStyles(){
	const s = document.createElement('style');
	s.textContent = `
		.btn-ripple{ position:absolute; border-radius:50%; transform:scale(0); background:rgba(255,255,255,0.14); animation:ripple .6s ease-out; pointer-events:none; }
		@keyframes ripple{ to{ transform:scale(1); opacity:0; } }
		.confetti-wrap .confetti{ position:absolute; border-radius:2px; transform:translateY(0); animation:confetti-fall 1.8s cubic-bezier(.2,.8,.2,1) forwards; }
		@keyframes confetti-fall{ to{ transform: translateY(220px) rotate(360deg); opacity:0; } }
	`;
	document.head.appendChild(s);
})();

// Enhanced PIP camera management
(function enhancedPIP() {
  const pip = document.getElementById('pip');
  const pipHandle = document.querySelector('.pip-handle');
  const pipResize = document.querySelector('.pip-resize');
  const videoCol = document.querySelector('.col-lg-8');
  
  if (!pip || !pipHandle || !pipResize || !videoCol) return;
  
  // Utilities
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  
  // Save/restore position
  const savePIPState = () => {
    const state = {
      width: pip.style.width,
      height: pip.style.height,
      left: pip.style.left,
      top: pip.style.top,
      right: pip.style.right,
      bottom: pip.style.bottom
    };
    localStorage.setItem('pip-state', JSON.stringify(state));
  };
  
  const loadPIPState = () => {
    try {
      const state = JSON.parse(localStorage.getItem('pip-state'));
      if (state) {
        Object.assign(pip.style, state);
      }
    } catch(e) {}
  };
  
  // Initialize position if stored
  loadPIPState();
  
  // Dragging
  let dragging = false;
  let startX = 0, startY = 0, startLeft = 0, startTop = 0;
  
  pipHandle.addEventListener('pointerdown', e => {
    e.preventDefault();
    dragging = true;
    pip.classList.add('dragging');
    pip.setPointerCapture?.(e.pointerId);
    
    const rect = pip.getBoundingClientRect();
    const parentRect = videoCol.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    startLeft = rect.left - parentRect.left;
    startTop = rect.top - parentRect.top;
    
    document.body.style.userSelect = 'none';
  });
  
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    
    const parentRect = videoCol.getBoundingClientRect();
    const pipRect = pip.getBoundingClientRect();
    
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    
    // Constrain to parent bounds with padding
    const newLeft = clamp(
      startLeft + dx,
      12,
      parentRect.width - pipRect.width - 12
    );
    const newTop = clamp(
      startTop + dy,
      12,
      parentRect.height - pipRect.height - 12
    );
    
    pip.style.left = newLeft + 'px';
    pip.style.top = newTop + 'px';
    pip.style.right = 'auto';
    pip.style.bottom = 'auto';
  });
  
  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    pip.classList.remove('dragging');
    document.body.style.userSelect = '';
    savePIPState();
  });
  
  // Resizing
  let resizing = false;
  let startW = 0, startH = 0;
  
  pipResize.addEventListener('pointerdown', e => {
    e.preventDefault();
    resizing = true;
    pip.classList.add('resizing');
    pipResize.setPointerCapture?.(e.pointerId);
    
    const rect = pip.getBoundingClientRect();
    startW = rect.width;
    startH = rect.height;
    startX = e.clientX;
    startY = e.clientY;
    
    document.body.style.userSelect = 'none';
  });
  
  window.addEventListener('pointermove', e => {
    if (!resizing) return;
    
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    
    // Maintain aspect ratio and size constraints
    const ratio = startW / startH;
    const newW = clamp(startW + dx, 160, videoCol.clientWidth - 24);
    const newH = clamp(startH + (dx / ratio), 120, videoCol.clientHeight - 24);
    
    pip.style.width = newW + 'px';
    pip.style.height = newH + 'px';
  });
  
  window.addEventListener('pointerup', () => {
    if (!resizing) return;
    resizing = false;
    pip.classList.remove('resizing');
    document.body.style.userSelect = '';
    savePIPState();
  });
  
  // Double-click to cycle positions
  pip.addEventListener('dblclick', () => {
    const positions = ['br', 'bl', 'tr', 'tl', 'center'];
    const current = pip.dataset.position || 'br';
    const next = positions[(positions.indexOf(current) + 1) % positions.length];
    
    const parentRect = videoCol.getBoundingClientRect();
    const pipRect = pip.getBoundingClientRect();
    
    pip.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    
    switch(next) {
      case 'br':
        pip.style.right = '24px';
        pip.style.bottom = '24px';
        pip.style.left = 'auto';
        pip.style.top = 'auto';
        break;
      case 'bl':
        pip.style.left = '24px';
        pip.style.bottom = '24px';
        pip.style.right = 'auto';
        pip.style.top = 'auto';
        break;
      case 'tr':
        pip.style.right = '24px';
        pip.style.top = '24px';
        pip.style.left = 'auto';
        pip.style.bottom = 'auto';
        break;
      case 'tl':
        pip.style.left = '24px';
        pip.style.top = '24px';
        pip.style.right = 'auto';
        pip.style.bottom = 'auto';
        break;
      case 'center':
        pip.style.left = ((parentRect.width - pipRect.width) / 2) + 'px';
        pip.style.top = ((parentRect.height - pipRect.height) / 2) + 'px';
        pip.style.right = 'auto';
        pip.style.bottom = 'auto';
        break;
    }
    
    pip.dataset.position = next;
    
    setTimeout(() => {
      pip.style.transition = '';
      savePIPState();
    }, 300);
  });
  
  // Fix PIP on window resize
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const parentRect = videoCol.getBoundingClientRect();
      const pipRect = pip.getBoundingClientRect();
      
      // Keep within bounds
      if (pipRect.right > parentRect.right - 12) {
        pip.style.left = (parentRect.width - pipRect.width - 12) + 'px';
      }
      if (pipRect.bottom > parentRect.bottom - 12) {
        pip.style.top = (parentRect.height - pipRect.height - 12) + 'px';
      }
      
      savePIPState();
    }, 100);
  });
})();
