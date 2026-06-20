// Application Logic - PowerPoint Karaoke
document.addEventListener("DOMContentLoaded", () => {
  // --- SHUFFLE POOL CLASS (Zero repeats during tournament) ---
  class ShufflePool {
    constructor(originalArray) {
      this.original = [...originalArray];
      this.pool = [];
      this.lastDrawn = null;
      this.refill();
    }

    refill() {
      let temp = [...this.original];
      if (temp.length === 0) {
        this.pool = [];
        return;
      }
      // Fisher-Yates shuffle
      for (let i = temp.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [temp[i], temp[j]] = [temp[j], temp[i]];
      }
      
      // Avoid drawing the last drawn item first after refill if possible
      if (temp.length > 1 && temp[temp.length - 1] === this.lastDrawn) {
        [temp[temp.length - 1], temp[0]] = [temp[0], temp[temp.length - 1]];
      }
      this.pool = temp;
    }

    draw() {
      if (this.pool.length === 0) {
        this.refill();
      }
      if (this.pool.length === 0) return null;
      this.lastDrawn = this.pool.pop();
      return this.lastDrawn;
    }
  }

  // App State
  const state = {
    players: [],
    currentPlayerIndex: 0,
    currentCategory: "corporate",
    categoryMode: "consistent", // consistent, random, selectable
    numSlides: 5,
    slideDuration: 45,
    gameState: "lobby", // lobby, playing, voting, scoreboard
    
    // Active Game State
    currentSlides: [],
    currentSlideIndex: 0,
    timerRemaining: 0,
    timerInterval: null,
    isPlaying: false,
    currentTopic: null,
    categoryTopicPools: {},
    globalTopicPool: null,
    
    // Shared category, topic, and global pools instantiated at tournament start
    categoryPools: {},
    topicPools: {},
    globalPools: {},
    
    // Ratings for current presentation
    ratings: {
      confidence: 0,
      logic: 0,
      comedy: 0
    }
  };

  // --- AUDIO SYNTHESIS MODULE (Web Audio API) ---
  const AudioSynth = {
    ctx: null,

    init() {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
    },

    playBeep(freq, type = 'sine', duration = 0.1, volume = 0.1) {
      this.init();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      
      gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.00001, this.ctx.currentTime + duration);
      
      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    },

    playTransition() {
      this.init();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.3);
      
      gainNode.gain.setValueAtTime(0.15, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      
      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      
      osc.start();
      osc.stop(now + 0.35);
    },

    playWarning() {
      // Urgent double-beep
      this.playBeep(440, 'sine', 0.15, 0.15);
      setTimeout(() => {
        this.playBeep(440, 'sine', 0.15, 0.15);
      }, 200);
    },

    playSuccess() {
      this.init();
      const now = this.ctx.currentTime;
      // Arpeggio
      const notes = [261.63, 329.63, 392.00, 523.25]; // C major
      notes.forEach((freq, index) => {
        setTimeout(() => {
          this.playBeep(freq, 'triangle', 0.25, 0.12);
        }, index * 100);
      });
    },

    playFailure() {
      this.init();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.5);
      
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      
      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      
      osc.start();
      osc.stop(now + 0.55);
    }
  };

  // --- CANVAS CONFETTI MODULE ---
  const Confetti = {
    canvas: null,
    ctx: null,
    particles: [],
    colors: ['#00f0ff', '#9d4edd', '#ff2e93', '#ffb703', '#39ff14'],
    animationFrame: null,

    init() {
      this.canvas = document.getElementById("confetti-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.resize();
      window.addEventListener("resize", () => this.resize());
    },

    resize() {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    },

    spawn(count = 100) {
      this.particles = [];
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * this.canvas.width,
          y: Math.random() * this.canvas.height - this.canvas.height,
          size: Math.random() * 8 + 6,
          color: this.colors[Math.floor(Math.random() * this.colors.length)],
          speedX: Math.random() * 4 - 2,
          speedY: Math.random() * 5 + 4,
          rotation: Math.random() * 360,
          rotationSpeed: Math.random() * 4 - 2
        });
      }
      if (!this.animationFrame) {
        this.animate();
      }
    },

    stop() {
      if (this.animationFrame) {
        cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
      }
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.particles = [];
    },

    animate() {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      let alive = false;

      this.particles.forEach(p => {
        p.y += p.speedY;
        p.x += p.speedX;
        p.rotation += p.rotationSpeed;

        if (p.y < this.canvas.height) {
          alive = true;
          this.ctx.save();
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate(p.rotation * Math.PI / 180);
          this.ctx.fillStyle = p.color;
          this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          this.ctx.restore();
        }
      });

      if (alive) {
        this.animationFrame = requestAnimationFrame(() => this.animate());
      } else {
        this.animationFrame = null;
      }
    }
  };

  // --- DYNAMIC SVG CHART GENERATOR ---
  const ChartGenerator = {
    render(chartData) {
      if (chartData.type === 'line') return this.line(chartData);
      if (chartData.type === 'bar') return this.bar(chartData);
      if (chartData.type === 'pie') return this.pie(chartData);
      if (chartData.type === 'venn') return this.venn(chartData);
      return '';
    },

    line(data) {
      const w = 400;
      const h = 220;
      const padding = 40;
      const points = data.data;
      const count = points.length;
      
      // Calculate coordinates
      const coords = points.map((val, idx) => {
        const x = padding + (idx / (count - 1)) * (w - padding * 2);
        // values are 0-100 mapped to height
        const y = h - padding - (val / 100) * (h - padding * 2);
        return { x, y };
      });
      
      let pathD = `M ${coords[0].x} ${coords[0].y}`;
      for (let i = 1; i < coords.length; i++) {
        pathD += ` L ${coords[i].x} ${coords[i].y}`;
      }
      
      const gridlines = [25, 50, 75].map(pct => {
        const y = h - padding - (pct / 100) * (h - padding * 2);
        return `<line class="chart-gridline" x1="${padding}" y1="${y}" x2="${w - padding}" y2="${y}" />`;
      }).join('');

      const circles = coords.map(c => 
        `<circle class="chart-point" cx="${c.x}" cy="${c.y}" r="6" />`
      ).join('');

      return `
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}">
          <defs>
            <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="var(--secondary)" />
              <stop offset="100%" stop-color="var(--accent)" />
            </linearGradient>
          </defs>
          <text class="chart-label-title" x="${w/2}" y="20">${data.title}</text>
          ${gridlines}
          <!-- Axes -->
          <line class="chart-axis" x1="${padding}" y1="${h - padding}" x2="${w - padding}" y2="${h - padding}" />
          <line class="chart-axis" x1="${padding}" y1="${padding}" x2="${padding}" y2="${h - padding}" />
          
          <!-- Path -->
          <path class="chart-line-path" d="${pathD}" stroke="url(#lineGrad)" />
          
          <!-- Points -->
          ${circles}
          
          <!-- Axis Labels -->
          <text class="chart-label" x="${w/2}" y="${h - 8}" text-anchor="middle">${data.xAxis}</text>
          <text class="chart-label" x="10" y="${h/2}" transform="rotate(-90 10 ${h/2})" text-anchor="middle">${data.yAxis}</text>
        </svg>
      `;
    },

    bar(data) {
      const w = 400;
      const h = 220;
      const padding = 45;
      const barCount = data.labels.length;
      const availWidth = w - padding * 2;
      const colWidth = availWidth / barCount;
      const barWidth = colWidth * 0.6;
      
      const bars = data.values.map((val, idx) => {
        const barHeight = (val / 100) * (h - padding * 2);
        const x = padding + idx * colWidth + (colWidth - barWidth) / 2;
        const y = h - padding - barHeight;
        const label = data.labels[idx];
        
        return `
          <g>
            <rect class="chart-bar" x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="url(#barGrad)" />
            <text class="chart-label" x="${x + barWidth/2}" y="${h - padding + 15}" text-anchor="middle" font-size="7">${label}</text>
            <text class="chart-label" x="${x + barWidth/2}" y="${y - 6}" text-anchor="middle" fill="var(--secondary)" font-weight="bold">${val}%</text>
          </g>
        `;
      }).join('');

      return `
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}">
          <defs>
            <linearGradient id="barGrad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stop-color="var(--primary)" />
              <stop offset="100%" stop-color="var(--secondary)" />
            </linearGradient>
          </defs>
          <text class="chart-label-title" x="${w/2}" y="20">${data.title}</text>
          <line class="chart-axis" x1="${padding - 10}" y1="${h - padding}" x2="${w - padding + 10}" y2="${h - padding}" />
          ${bars}
        </svg>
      `;
    },

    pie(data) {
      const w = 400;
      const h = 220;
      const cx = 140;
      const cy = 110;
      const r = 70;
      
      let accumulatedPercent = 0;
      const colors = ['var(--primary)', 'var(--secondary)', 'var(--accent)', '#ffb703', '#39ff14'];
      
      // Calculate pie paths
      const slices = data.slices.map((slice, idx) => {
        const startPercent = accumulatedPercent;
        accumulatedPercent += slice.value / 100;
        
        const [startX, startY] = this.getCoordinatesForPercent(startPercent);
        const [endX, endY] = this.getCoordinatesForPercent(accumulatedPercent);
        
        // Offset coords with cx, cy and r
        const x1 = cx + startX * r;
        const y1 = cy + startY * r;
        const x2 = cx + endX * r;
        const y2 = cy + endY * r;
        
        const largeArcFlag = slice.value > 50 ? 1 : 0;
        const pathData = `
          M ${cx} ${cy}
          L ${x1} ${y1}
          A ${r} ${r} 0 ${largeArcFlag} 1 ${x2} ${y2}
          Z
        `;
        
        return {
          path: `<path class="chart-pie-slice" d="${pathData}" fill="${colors[idx % colors.length]}" />`,
          legend: `
            <g transform="translate(250, ${50 + idx * 25})">
              <rect width="12" height="12" rx="2" fill="${colors[idx % colors.length]}" />
              <text x="20" y="10" fill="var(--text-main)" font-size="8" font-family="var(--font-body)">
                ${slice.label} (${slice.value}%)
              </text>
            </g>
          `
        };
      });

      return `
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}">
          <text class="chart-label-title" x="${w/2}" y="20">${data.title}</text>
          <g>
            ${slices.map(s => s.path).join('')}
          </g>
          <g>
            ${slices.map(s => s.legend).join('')}
          </g>
        </svg>
      `;
    },

    getCoordinatesForPercent(percent) {
      // Rotate by -90deg so it starts at the top
      const x = Math.cos(2 * Math.PI * percent - Math.PI / 2);
      const y = Math.sin(2 * Math.PI * percent - Math.PI / 2);
      return [x, y];
    },

    venn(data) {
      const w = 400;
      const h = 220;
      
      return `
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}">
          <text class="chart-label-title" x="${w/2}" y="20">${data.title}</text>
          
          <!-- Venn Circles -->
          <circle class="venn-circle-left" cx="160" cy="115" r="60" />
          <circle class="venn-circle-right" cx="240" cy="115" r="60" />
          
          <!-- Left Label -->
          <text class="venn-text" x="120" y="118">${data.leftLabel}</text>
          
          <!-- Right Label -->
          <text class="venn-text" x="280" y="118">${data.rightLabel}</text>
          
          <!-- Intersection Details (Wrap text using foreignObject) -->
          <foreignObject x="165" y="85" width="70" height="65">
            <div xmlns="http://www.w3.org/1999/xhtml" style="
              color: white; 
              font-family: var(--font-body); 
              font-size: 7.5px; 
              font-weight: 600;
              text-align: center;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100%;
              line-height: 1.15;
            ">
              ${data.intersection}
            </div>
          </foreignObject>
        </svg>
      `;
    }
  };

  // --- OFFLINE SVG FALLBACK ILLUSTRATION GENERATOR ---
  window.handleImageError = (imgEl, title, categoryKey) => {
    console.log("Image failed to load, generating offline fallback for:", title);
    
    // Hide spinner
    const spinner = imgEl.previousElementSibling;
    if (spinner && spinner.id === "slide-img-spinner") {
      spinner.style.display = "none";
    }
    
    // Determine category icon/theme
    let icon = "✨";
    let color1 = "#00f0ff";
    let color2 = "#9d4edd";
    
    if (categoryKey === "corporate") {
      icon = "⚙️";
      color1 = "#3b82f6";
      color2 = "#1d4ed8";
    } else if (categoryKey === "science") {
      icon = "⚛️";
      color1 = "#10b981";
      color2 = "#047857";
    } else if (categoryKey === "conspiracy") {
      icon = "👁️";
      color1 = "#f59e0b";
      color2 = "#b45309";
    } else if (categoryKey === "struggles") {
      icon = "☕";
      color1 = "#ec4899";
      color2 = "#be185d";
    } else if (categoryKey === "ai") {
      icon = "🤖";
      color1 = "#8b5cf6";
      color2 = "#6d28d9";
    } else if (categoryKey === "lifehacks") {
      icon = "🛠️";
      color1 = "#f43f5e";
      color2 = "#be123c";
    }
    
    // Create inline SVG
    const svgMarkup = `
      <svg class="offline-fallback-svg" viewBox="0 0 400 300" style="width: 100%; height: 100%; border-radius: 8px; background: linear-gradient(135deg, #090d16 0%, #151b2e 100%); border: 1px solid rgba(255, 255, 255, 0.08); display: block;">
        <defs>
          <linearGradient id="glowGrad-${categoryKey}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${color1}" />
            <stop offset="100%" stop-color="${color2}" />
          </linearGradient>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255, 255, 255, 0.03)" stroke-width="1" />
          </pattern>
        </defs>
        
        <rect width="100%" height="100%" fill="url(#grid)" />
        
        <circle cx="200" cy="130" r="70" fill="url(#glowGrad-${categoryKey})" opacity="0.15" filter="blur(20px)" />
        <circle cx="200" cy="130" r="50" fill="none" stroke="url(#glowGrad-${categoryKey})" stroke-width="2" stroke-dasharray="8, 4" opacity="0.6" />
        <circle cx="200" cy="130" r="58" fill="none" stroke="${color1}" stroke-width="1" opacity="0.3" />
        
        <text x="200" y="148" font-size="48" text-anchor="middle" style="user-select: none;">${icon}</text>
        
        <path d="M 15 30 L 15 15 L 30 15" fill="none" stroke="${color1}" stroke-width="2" opacity="0.7" />
        <path d="M 385 30 L 385 15 L 370 15" fill="none" stroke="${color1}" stroke-width="2" opacity="0.7" />
        <path d="M 15 270 L 15 285 L 30 285" fill="none" stroke="${color1}" stroke-width="2" opacity="0.7" />
        <path d="M 385 270 L 385 285 L 370 285" fill="none" stroke="${color1}" stroke-width="2" opacity="0.7" />
        
        <rect x="20" y="225" width="360" height="55" rx="6" fill="rgba(255, 255, 255, 0.02)" stroke="rgba(255, 255, 255, 0.05)" />
        <text x="200" y="248" fill="#fff" font-size="12" font-weight="bold" font-family="'Inter', sans-serif" text-anchor="middle">${title}</text>
        <text x="200" y="266" fill="#8892b0" font-size="8.5" font-family="'Inter', sans-serif" text-anchor="middle" letter-spacing="1">OFFLINE VISUALISIERUNG GESTARTET</text>
      </svg>
    `;
    
    const parent = imgEl.parentElement;
    if (parent) {
      const svgContainer = document.createElement("div");
      svgContainer.innerHTML = svgMarkup;
      imgEl.style.display = "none";
      parent.appendChild(svgContainer.firstElementChild);
    }
  };

  // --- SLIDE GENERATOR ENGINE ---
  const SlideGenerator = {
    generateDeck(categoryKey, numSlides, presenterName, pools) {
      const category = slidesData.categories[categoryKey] || slidesData.categories.corporate;
      const deck = [];

      // If pools are not passed (or empty), initialize temporary local ones using first topic as fallback
      let activePools = pools;
      if (!activePools || !activePools.titles) {
        const firstTopic = category.topics[0];
        activePools = {
          titles: new ShufflePool(firstTopic.titles),
          bullets: new ShufflePool(firstTopic.bullets),
          genericBullets: new ShufflePool(slidesData.genericBullets),
          charts: new ShufflePool(firstTopic.charts),
          quotes: new ShufflePool(firstTopic.quotes),
          images: new ShufflePool(firstTopic.images || []),
          conclusions: new ShufflePool(firstTopic.conclusions || [])
        };
      }

      // 1. Title Slide (Always)
      const titleObj = activePools.titles.draw();
      deck.push({
        type: 'title',
        title: titleObj.title,
        subtitle: titleObj.subtitle,
        presenter: presenterName
      });

      // Define patterns of templates for intermediate slides (High image density)
      const slideTypes = [];
      const numIntermediates = numSlides - 2;
      for (let i = 0; i < numIntermediates; i++) {
        if (i % 2 === 0) {
          slideTypes.push('image');
        } else {
          // Alternate between bullets, chart, and quote
          const altIndex = Math.floor(i / 2) % 3;
          if (altIndex === 0) {
            slideTypes.push('bullets');
          } else if (altIndex === 1) {
            slideTypes.push('chart');
          } else {
            slideTypes.push('quote');
          }
        }
      }
      
      // Build intermediate slides
      slideTypes.forEach((type, index) => {
        if (type === 'bullets') {
          const slideBullets = [];
          for (let b = 0; b < 3; b++) {
            const bullet = activePools.bullets.draw() || activePools.genericBullets.draw();
            slideBullets.push(bullet);
          }
          deck.push({
            type: 'bullets',
            header: `Wichtige Erkenntnisse #${index + 1}`,
            bullets: slideBullets
          });
        } 
        else if (type === 'chart') {
          const chartData = activePools.charts.draw();
          
          // Generate a custom bullet point for the right side of the chart slide
          const descBullet = activePools.bullets.draw() || activePools.genericBullets.draw();
          
          deck.push({
            type: 'chart',
            chartData: chartData,
            bullets: [
              descBullet,
              "Quelle: Unverifizierte wissenschaftliche Vermutung.",
              "Fehlertoleranz: ±99,9%"
            ]
          });
        } 
        else if (type === 'image') {
          const imgObj = activePools.images.draw();
          deck.push({
            type: 'image',
            src: imgObj.src,
            title: imgObj.title,
            bullets: imgObj.bullets
          });
        }
        else if (type === 'quote') {
          const quoteObj = activePools.quotes.draw();
          deck.push({
            type: 'quote',
            text: quoteObj.text,
            author: quoteObj.author
          });
        }
      });

      // Final Slide (Conclusion / Call to Action)
      const conclusionObj = activePools.conclusions.draw() || {
        header: "Fazit & Handlungsbedarf",
        bullets: [
          "Einrichtung einer Taskforce zur Untersuchung der Auswirkungen dieses Vortrags",
          "Sofortigen Panikkauf oder Kaffeebrühen einleiten",
          "Gibt es Fragen? (Bitte halten Sie diese rein rhetorisch)"
        ]
      };

      deck.push({
        type: 'bullets',
        header: conclusionObj.header,
        bullets: conclusionObj.bullets
      });

      return deck;
    }
  };

  // --- UI RENDER MODULE ---
  const UIRenderer = {
    // Switch between views
    showView(viewId) {
      document.querySelectorAll(".view-container").forEach(el => {
        el.classList.remove("active");
      });
      document.getElementById(viewId).classList.add("active");
      
      // Stop confetti if exiting scoreboard
      if (viewId !== 'view-scoreboard') {
        Confetti.stop();
      }
    },

    renderPlayerList() {
      const cardsContainer = document.getElementById("player-cards");
      if (state.players.length === 0) {
        cardsContainer.innerHTML = `<div style="text-align: center; color: var(--text-dark); padding: 2rem;">Noch keine Spieler hinzugefügt. Füge unten Spieler hinzu, um zu starten!</div>`;
        return;
      }

      cardsContainer.innerHTML = state.players.map((p, idx) => `
        <div class="player-card">
          <div class="player-name">
            <div class="player-avatar">${p.name.charAt(0).toUpperCase()}</div>
            <span>${p.name}</span>
          </div>
          <button class="btn btn-danger btn-sm delete-player-btn" data-index="${idx}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;">Entfernen</button>
        </div>
      `).join('');

      // Add delete listeners
      document.querySelectorAll(".delete-player-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          const idx = parseInt(e.target.getAttribute("data-index"));
          state.players.splice(idx, 1);
          this.renderPlayerList();
          this.savePlayersToStorage();
        });
      });
    },

    savePlayersToStorage() {
      localStorage.setItem("ppk_players", JSON.stringify(state.players.map(p => p.name)));
    },

    loadPlayersFromStorage() {
      const saved = localStorage.getItem("ppk_players");
      if (saved) {
        try {
          const names = JSON.parse(saved);
          state.players = names.map(name => ({ name, score: 0, presentations: 0 }));
          this.renderPlayerList();
        } catch (e) {
          console.error("Failed to load players from cache", e);
        }
      }
    },

    renderSlide(slideObj) {
      const screen = document.getElementById("projector-inner");
      screen.classList.add("slide-transitioning");

      // Give 250ms for transition
      setTimeout(() => {
        screen.innerHTML = "";
        
        if (slideObj.type === 'title') {
          screen.innerHTML = `
            <div class="slide-title-layout">
              <h2>${slideObj.title}</h2>
              <p class="slide-subtitle">${slideObj.subtitle}</p>
              <div class="slide-author">Präsentiert von: <strong>${slideObj.presenter}</strong></div>
            </div>
          `;
        } 
        else if (slideObj.type === 'bullets') {
          screen.innerHTML = `
            <div class="slide-bullets-layout full-width">
              <div>
                <h3 class="slide-header">${slideObj.header}</h3>
                <ul class="slide-bullets-list">
                  ${slideObj.bullets.map(b => `<li>${b}</li>`).join('')}
                </ul>
              </div>
            </div>
          `;
        } 
        else if (slideObj.type === 'quote') {
          screen.innerHTML = `
            <div class="slide-quote-layout">
              <div class="quote-mark">“</div>
              <p class="quote-text">${slideObj.text}</p>
              <p class="quote-author">— ${slideObj.author}</p>
            </div>
          `;
        } 
        else if (slideObj.type === 'chart') {
          const svgMarkup = ChartGenerator.render(slideObj.chartData);
          screen.innerHTML = `
            <div class="slide-chart-layout">
              <div class="chart-visual-box">
                ${svgMarkup}
              </div>
              <div style="text-align: left;">
                <h3 class="slide-header" style="font-size: 1.6rem; margin-bottom: 1rem;">Analyse der Kennzahlen</h3>
                <ul class="slide-bullets-list" style="gap: 0.75rem;">
                  ${slideObj.bullets.map(b => `<li style="font-size: 1rem;">${b}</li>`).join('')}
                </ul>
              </div>
            </div>
          `;
        }
        else if (slideObj.type === 'image') {
          screen.innerHTML = `
            <div class="slide-image-layout">
              <div class="image-visual-frame">
                <div class="image-spinner" id="slide-img-spinner"></div>
                <img id="slide-img" src="${slideObj.src}" alt="${slideObj.title}" style="display: none;" onload="document.getElementById('slide-img-spinner').style.display='none'; this.style.display='block';" onerror="window.handleImageError(this, \`${slideObj.title.replace(/'/g, "\\'")}\`, \`${state.currentCategory}\`)">
              </div>
              <div style="text-align: left;">
                <h3 class="slide-header" style="font-size: 1.8rem; color: var(--accent); margin-bottom: 1.25rem;">${slideObj.title}</h3>
                <ul class="slide-bullets-list" style="gap: 0.85rem;">
                  ${slideObj.bullets.map(b => `<li style="font-size: 1.1rem;">${b}</li>`).join('')}
                </ul>
              </div>
            </div>
          `;
        }

        screen.classList.remove("slide-transitioning");
      }, 250);
    },

    renderScoreboard() {
      const container = document.getElementById("leaderboard-box");
      // Sort players by average score (to prevent bias from number of turns)
      const sorted = [...state.players].sort((a, b) => {
        const scoreA = a.presentations > 0 ? (a.score / a.presentations) : 0;
        const scoreB = b.presentations > 0 ? (b.score / b.presentations) : 0;
        return scoreB - scoreA;
      });

      if (sorted.length === 0) {
        container.innerHTML = `<div style="text-align: center; color: var(--text-dark); padding: 2rem;">Bisher wurden keine Ergebnisse aufgezeichnet.</div>`;
        return;
      }

      container.innerHTML = sorted.map((p, idx) => {
        const avgScore = p.presentations > 0 ? (p.score / p.presentations).toFixed(1) : "0.0";
        return `
          <div class="leaderboard-item">
            <div class="leaderboard-rank">#${idx + 1}</div>
            <div class="leaderboard-name">
              <div class="player-avatar" style="background: ${idx === 0 ? '#ffd700' : 'linear-gradient(135deg, var(--secondary), var(--primary))'}; color: var(--bg-darkest)">
                ${p.name.charAt(0).toUpperCase()}
              </div>
              <span>${p.name}</span>
            </div>
            <div class="leaderboard-score">
              ${avgScore} <span style="font-size: 0.8rem; font-weight: normal; color: var(--text-muted)">Punkte Ø (${p.presentations} Runde${p.presentations === 1 ? '' : 'n'})</span>
            </div>
          </div>
        `;
      }).join('');
    }
  };

  // --- GAME ACTIONS & CONTROLS ---
  
  // Game loop timer
  function startTimer() {
    clearInterval(state.timerInterval);
    state.timerRemaining = state.slideDuration;
    updateTimerUI();
    
    state.timerInterval = setInterval(() => {
      state.timerRemaining--;
      updateTimerUI();

      if (state.timerRemaining <= 5 && state.timerRemaining > 0) {
        AudioSynth.playBeep(330, 'sine', 0.08, 0.1); // subtle ticking countdown beep
      }

      if (state.timerRemaining <= 0) {
        clearInterval(state.timerInterval);
        AudioSynth.playWarning(); // alert sound
        
        // Auto advance slide or finish
        if (state.currentSlideIndex < state.currentSlides.length - 1) {
          nextSlide();
        } else {
          finishPresentation();
        }
      }
    }, 1000);
  }

  function updateTimerUI() {
    const valueEl = document.getElementById("timer-value");
    const circle = document.getElementById("timer-progress");
    const container = document.querySelector(".timer-circle");
    
    valueEl.textContent = state.timerRemaining;

    // Calculate stroke dashoffset (220 is standard dasharray)
    const pct = state.timerRemaining / state.slideDuration;
    const offset = 220 - (220 * pct);
    circle.style.strokeDashoffset = offset;

    // Warning style when time is short (under 7 seconds)
    if (state.timerRemaining <= 7) {
      container.classList.add("warning");
    } else {
      container.classList.remove("warning");
    }
  }

  // --- DYNAMIC TOPIC-SPECIFIC CHALLENGE GENERATOR ---
  function drawChallenge() {
    const isTopicRelation = Math.random() < 0.5;
    let challengeText = "";
    if (isTopicRelation && state.currentTopic) {
      const topicName = state.currentTopic.name;
      const templates = [
        `Was haben die Infos auf dieser Folie eigentlich mit dem Thema „${topicName}“ zu tun?`,
        `Erkläre dem Publikum: Inwiefern stützt diese Folie das Thema „${topicName}“?`,
        `Wie erklärt das Thema „${topicName}“ dieses Phänomen hier?`,
        `Was verschweigt uns das Thema „${topicName}“ bei dieser Abbildung?`,
        `Erkläre dem Publikum: Warum ist diese Folie ein Meilenstein für „${topicName}“?`
      ];
      challengeText = templates[Math.floor(Math.random() * templates.length)];
    } else {
      challengeText = state.globalPools.challenges.draw();
    }
    document.getElementById("improv-challenge-text").textContent = challengeText;
  }

  function nextSlide() {
    if (state.currentSlideIndex < state.currentSlides.length - 1) {
      state.currentSlideIndex++;
      UIRenderer.renderSlide(state.currentSlides[state.currentSlideIndex]);
      AudioSynth.playTransition();
      
      // Update Slide HUD number
      document.getElementById("current-slide-num").textContent = state.currentSlideIndex + 1;
      
      // Draw challenge
      drawChallenge();
      
      startTimer();
    } else {
      // Transition to voting screen on the last slide
      finishPresentation();
    }
  }

  function prevSlide() {
    if (state.currentSlideIndex > 0) {
      state.currentSlideIndex--;
      UIRenderer.renderSlide(state.currentSlides[state.currentSlideIndex]);
      AudioSynth.playTransition();
      
      // Update HUD
      document.getElementById("current-slide-num").textContent = state.currentSlideIndex + 1;
      
      // Draw challenge
      drawChallenge();
      
      startTimer();
    }
  }

  function finishPresentation() {
    clearInterval(state.timerInterval);
    state.isPlaying = false;
    AudioSynth.playSuccess();
    
    // Setup Voting screen details
    const presenterName = state.players[state.currentPlayerIndex].name;
    document.getElementById("voting-presenter-name").textContent = presenterName;
    
    // Reset star buttons
    resetStars();
    
    // Move to voting view
    state.gameState = "voting";
    UIRenderer.showView("view-voting");
  }

  function resetStars() {
    state.ratings = { confidence: 0, logic: 0, comedy: 0 };
    document.querySelectorAll(".star-rating").forEach(ratingGroup => {
      ratingGroup.querySelectorAll(".star").forEach(star => {
        star.classList.remove("filled");
      });
    });
  }

  function showPreStartScreen() {
    state.gameState = "prestart";
    const presenter = state.players[state.currentPlayerIndex];
    document.getElementById("prestart-player-name").textContent = presenter.name;

    const selectTopicForCategory = (catKey) => {
      state.currentCategory = catKey;
      state.currentTopic = state.categoryTopicPools[catKey].draw();
      const selTopicNameEl = document.getElementById("prestart-selectable-topic-name");
      if (selTopicNameEl && state.currentTopic) {
        selTopicNameEl.textContent = state.currentTopic.name;
      }
    };

    if (state.categoryMode === "consistent") {
      document.getElementById("prestart-category-info-box").style.display = "block";
      document.getElementById("prestart-category-selection-box").style.display = "none";
      document.getElementById("prestart-category-name").textContent = slidesData.categories[state.currentCategory].name;
      
      state.currentTopic = state.categoryTopicPools[state.currentCategory].draw();
      document.getElementById("prestart-topic-name").textContent = state.currentTopic ? state.currentTopic.name : "";
    } else if (state.categoryMode === "random") {
      document.getElementById("prestart-category-info-box").style.display = "block";
      document.getElementById("prestart-category-selection-box").style.display = "none";
      
      const keys = Object.keys(slidesData.categories);
      state.currentCategory = keys[Math.floor(Math.random() * keys.length)];
      document.getElementById("prestart-category-name").textContent = slidesData.categories[state.currentCategory].name;
      
      state.currentTopic = state.categoryTopicPools[state.currentCategory].draw();
      document.getElementById("prestart-topic-name").textContent = state.currentTopic ? state.currentTopic.name : "";
    } else if (state.categoryMode === "selectable") {
      document.getElementById("prestart-category-info-box").style.display = "none";
      document.getElementById("prestart-category-selection-box").style.display = "block";
      
      const grid = document.getElementById("prestart-categories-grid");
      grid.innerHTML = Object.keys(slidesData.categories).map(catKey => {
        const cat = slidesData.categories[catKey];
        const isSelected = state.currentCategory === catKey ? "selected" : "";
        return `
          <div class="category-option-prestart ${isSelected}" data-category="${catKey}">
            <h5>${cat.name}</h5>
            <p>${cat.description}</p>
          </div>
        `;
      }).join('');
      
      selectTopicForCategory(state.currentCategory);
      
      document.querySelectorAll(".category-option-prestart").forEach(opt => {
        opt.addEventListener("click", () => {
          document.querySelectorAll(".category-option-prestart").forEach(o => o.classList.remove("selected"));
          opt.classList.add("selected");
          const clickedCat = opt.getAttribute("data-category");
          AudioSynth.playBeep(329.63, 'sine', 0.08, 0.08);
          selectTopicForCategory(clickedCat);
        });
      });
    }

    UIRenderer.showView("view-prestart");
  }

  function submitVotes() {
    // Validate that ratings were entered (at least some interaction)
    const { confidence, logic, comedy } = state.ratings;
    if (confidence === 0 || logic === 0 || comedy === 0) {
      alert("Bitte bewerte alle Kategorien, bevor du fortfährst!");
      return;
    }

    const averageRating = (confidence + logic + comedy) / 3;
    const finalPoints = Math.round(averageRating * 20); // Map 1-5 stars to 20-100 points
    
    // Add to current player's score
    const p = state.players[state.currentPlayerIndex];
    p.score += finalPoints;
    p.presentations += 1;

    // Advance presenter
    state.currentPlayerIndex++;
    if (state.currentPlayerIndex < state.players.length) {
      // Prompt next presenter
      alert(`Als Nächstes an der Reihe: ${state.players[state.currentPlayerIndex].name}! Bereite dich vor!`);
      showPreStartScreen();
    } else {
      // Everyone has presented, show scoreboard
      AudioSynth.playSuccess();
      state.gameState = "scoreboard";
      UIRenderer.renderScoreboard();
      UIRenderer.showView("view-scoreboard");
      
      // Trigger confetti!
      Confetti.spawn(120);
    }
  }

  function startActivePresentation() {
    state.isPlaying = true;
    state.currentSlideIndex = 0;
    
    const presenter = state.players[state.currentPlayerIndex];
    
    // Set speaker info in HUD
    document.getElementById("speaker-name-display").textContent = presenter.name;
    document.getElementById("current-slide-num").textContent = "1";
    document.getElementById("total-slide-num").textContent = state.numSlides;
    
    if (!state.currentTopic) {
      state.currentTopic = state.categoryTopicPools[state.currentCategory].draw();
    }
    
    const topicKey = state.currentTopic.key;
    
    // Construct active pools for this topic
    const activePools = {
      titles: state.topicPools[topicKey].titles,
      bullets: state.topicPools[topicKey].bullets,
      charts: state.topicPools[topicKey].charts,
      quotes: state.topicPools[topicKey].quotes,
      conclusions: state.topicPools[topicKey].conclusions,
      images: state.topicPools[topicKey].images,
      challenges: state.globalPools.challenges,
      genericBullets: state.globalPools.genericBullets
    };

    // Generate slide deck
    state.currentSlides = SlideGenerator.generateDeck(state.currentCategory, state.numSlides, presenter.name, activePools);
    
    // Render first slide
    UIRenderer.renderSlide(state.currentSlides[0]);
    
    // Show game view
    state.gameState = "playing";
    UIRenderer.showView("view-game");
    
    // Select first challenge (with topic integration)
    drawChallenge();
    
    // Start countdown
    setTimeout(() => {
      AudioSynth.playBeep(440, 'triangle', 0.25, 0.15); // Start horn sound
      startTimer();
    }, 500);
  }

  // --- INITIALIZE EVENT LISTENERS & DELEGATION ---

  // 1. Lobby screen inputs
  const addPlayerInput = document.getElementById("player-name-input");
  const addPlayerBtn = document.getElementById("add-player-btn");
  
  function triggerAddPlayer() {
    const name = addPlayerInput.value.trim();
    if (name) {
      if (state.players.some(p => p.name.toLowerCase() === name.toLowerCase())) {
        alert("Spieler existiert bereits!");
        return;
      }
      state.players.push({ name: name, score: 0, presentations: 0 });
      addPlayerInput.value = "";
      UIRenderer.renderPlayerList();
      UIRenderer.savePlayersToStorage();
      AudioSynth.playBeep(523.25, 'sine', 0.1, 0.1); // Add sound
    }
  }

  addPlayerBtn.addEventListener("click", triggerAddPlayer);
  addPlayerInput.addEventListener("keypress", (e) => {
    if (e.key === 'Enter') triggerAddPlayer();
  });

  // Category selection cards in lobby
  document.querySelectorAll(".category-option").forEach(card => {
    card.addEventListener("click", () => {
      document.querySelectorAll(".category-option").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      state.currentCategory = card.getAttribute("data-category");
      AudioSynth.playBeep(329.63, 'sine', 0.08, 0.08); // Blip sound
    });
  });

  // Settings inputs
  const slideCountSelect = document.getElementById("slide-count-select");
  slideCountSelect.addEventListener("change", (e) => {
    state.numSlides = parseInt(e.target.value);
  });

  const slideDurationSelect = document.getElementById("slide-duration-select");
  slideDurationSelect.addEventListener("change", (e) => {
    state.slideDuration = parseInt(e.target.value);
  });

  // Start game button click handler
  document.getElementById("start-game-btn").addEventListener("click", () => {
    if (state.players.length === 0) {
      alert("Bitte füge mindestens einen Spieler hinzu, um PowerPoint-Karaoke zu starten!");
      return;
    }
    
    // Read category mode
    state.categoryMode = document.querySelector('input[name="category-mode"]:checked').value;
    
    // Reset tournament state
    state.currentPlayerIndex = 0;
    state.players.forEach(p => {
      p.score = 0;
      p.presentations = 0;
    });

    // Instantiate Topic pools for each category
    state.categoryTopicPools = {};
    state.topicPools = {};
    for (const catKey of Object.keys(slidesData.categories)) {
      const cat = slidesData.categories[catKey];
      state.categoryTopicPools[catKey] = new ShufflePool(cat.topics);
      for (const topic of cat.topics) {
        state.topicPools[topic.key] = {
          titles: new ShufflePool(topic.titles),
          bullets: new ShufflePool(topic.bullets),
          charts: new ShufflePool(topic.charts),
          quotes: new ShufflePool(topic.quotes),
          conclusions: new ShufflePool(topic.conclusions || []),
          images: new ShufflePool(topic.images || [])
        };
      }
    }
    
    // Create global topic pool in case we need random topics across categories
    const allTopics = [];
    for (const catKey of Object.keys(slidesData.categories)) {
      allTopics.push(...slidesData.categories[catKey].topics);
    }
    state.globalTopicPool = new ShufflePool(allTopics);
    
    state.globalPools = {
      challenges: new ShufflePool(slidesData.challenges),
      genericBullets: new ShufflePool(slidesData.genericBullets)
    };

    AudioSynth.playSuccess();
    showPreStartScreen();
  });

  // Pre-start launch button
  document.getElementById("prestart-launch-btn").addEventListener("click", () => {
    AudioSynth.playSuccess();
    startActivePresentation();
  });

  // 2. Game screen controls
  document.getElementById("prev-slide-btn").addEventListener("click", prevSlide);
  document.getElementById("next-slide-btn").addEventListener("click", nextSlide);
  document.getElementById("skip-timer-btn").addEventListener("click", () => {
    // Jump timer to zero
    state.timerRemaining = 1;
  });
  document.getElementById("end-presentation-btn").addEventListener("click", () => {
    if (confirm("Bist du sicher, dass du diese Präsentation vorzeitig beenden und zur Bewertung übergehen möchtest?")) {
      finishPresentation();
    }
  });

  // 3. Voting stars behavior
  document.querySelectorAll(".star-rating").forEach(ratingGroup => {
    const categoryName = ratingGroup.getAttribute("data-rating-cat");
    const stars = ratingGroup.querySelectorAll(".star");
    
    stars.forEach(star => {
      star.addEventListener("click", () => {
        const value = parseInt(star.getAttribute("data-val"));
        state.ratings[categoryName] = value;
        AudioSynth.playBeep(440 + value * 50, 'sine', 0.08, 0.1); // Tone ascends with stars
        
        // Highlight stars
        stars.forEach(s => {
          const val = parseInt(s.getAttribute("data-val"));
          if (val <= value) {
            s.classList.add("filled");
            s.textContent = "★";
          } else {
            s.classList.remove("filled");
            s.textContent = "☆";
          }
        });
      });
    });
  });

  // Submit votes btn
  document.getElementById("submit-votes-btn").addEventListener("click", submitVotes);

  // 4. Scoreboard buttons
  document.getElementById("btn-restart").addEventListener("click", () => {
    state.gameState = "lobby";
    UIRenderer.showView("view-lobby");
  });

  // Start Audio Context on user first click (bypass browser audio sandbox security)
  document.body.addEventListener("click", () => {
    AudioSynth.init();
  }, { once: true });

  // Init app
  Confetti.init();
  UIRenderer.loadPlayersFromStorage();
  UIRenderer.showView("view-lobby");
});
