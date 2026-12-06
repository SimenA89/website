// ========================================
// 3D LANDING PAGE - ROBUST VERSION
// Loads Three.js globally, works on localhost without importmap
// ========================================

(function() {
  'use strict';

  // ========================================
  // CONFIGURATION & STATE
  // ========================================

  const CONFIG = {
    hero: {
      particleCount: 1500,
      connectionDistance: 120,
      rotationSpeed: 0.00008,
    },
    about: {
      torusKnotRadius: 1.5,
      tubeRadius: 0.35,
      tubularSegments: 80,
      radialSegments: 12,
      p: 3,
      q: 4,
    },
    cta: {
      particleCount: 800,
      sphereRadius: 3,
      pulseSpeed: 0.0015,
    },
    performance: {
      reduceOnMobile: true,
      maxParticlesMobile: 800,
    }
  };

  const state = {
    isMobile: window.innerWidth < 768,
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    theme: document.body.getAttribute('data-theme') || 'light',
    mouse: { x: 0, y: 0 },
    three: null,
    heroScene: null,
    heroRenderer: null,
    heroCamera: null,
    heroParticles: null,
    heroLines: null,
    aboutScene: null,
    aboutRenderer: null,
    aboutCamera: null,
    aboutMesh: null,
    ctaScene: null,
    ctaRenderer: null,
    ctaCamera: null,
    ctaParticles: null,
    animationId: null,
    lastTime: 0,
    initialized: false,
    threeLoadAttempted: false,
    threeLoadFailed: false,
  };

  // ========================================
  // UTILITY FUNCTIONS
  // ========================================

  function lerp(start, end, factor) {
    return start + (end - start) * factor;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getThemeColors() {
    const isDark = state.theme === 'dark';
    return {
      primary: isDark ? 0x38bdf8 : 0x4f46e5,
      secondary: isDark ? 0x06b6d4 : 0x6366f1,
      accent: isDark ? 0x22d3ee : 0x818cf8,
      background: isDark ? 0x0b1120 : 0xf8fafc,
      particle: isDark ? 0x38bdf8 : 0x4f46e5,
      particleDim: isDark ? 0x0ea5e9 : 0x6366f1,
      line: isDark ? 0x38bdf8 : 0x4f46e5,
      glow: isDark ? 0x38bdf8 : 0x4f46e5,
    };
  }

  function hexToRgb(hex) {
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return [r, g, b];
  }

  // ========================================
  // THREE.JS LOADER
  // ========================================

  function loadThreeJS() {
    return new Promise((resolve, reject) => {
      if (window.THREE) {
        state.three = window.THREE;
        resolve(window.THREE);
        return;
      }

      if (state.threeLoadAttempted) {
        reject(new Error('Three.js load already attempted'));
        return;
      }
      state.threeLoadAttempted = true;

      // Load Three.js from CDN as global script
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/three@0.160.0/build/three.min.js';
      script.crossOrigin = 'anonymous';
      script.onload = () => {
        if (window.THREE) {
          state.three = window.THREE;
          // Load OrbitControls
          loadOrbitControls().then(resolve).catch(reject);
        } else {
          reject(new Error('Three.js loaded but not available on window'));
        }
      };
      script.onerror = () => {
        state.threeLoadFailed = true;
        reject(new Error('Failed to load Three.js from CDN'));
      };
      document.head.appendChild(script);
    });
  }

  function loadOrbitControls() {
    return new Promise((resolve, reject) => {
      if (state.three.OrbitControls) {
        resolve(state.three);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js';
      script.crossOrigin = 'anonymous';
      script.type = 'module'; // OrbitControls is ES module
      script.onload = () => resolve(state.three);
      script.onerror = () => {
        // OrbitControls failed, but Three.js works - continue without it
        console.warn('OrbitControls failed to load, continuing without');
        resolve(state.three);
      };
      document.head.appendChild(script);
    });
  }

  // ========================================
  // FALLBACK UI (when 3D fails)
  // ========================================

  function showFallbackUI() {
    document.body.classList.add('no-3d');
    
    // Hide 3D containers
    const containers = [
      'hero-3d-container',
      'about-3d-container',
      'cta-3d-container'
    ];
    containers.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });

    // Hide background canvases
    ['canvas-container', 'particles-canvas'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });

    // Ensure content is visible
    document.querySelectorAll('.hero-content, .section-3d, .expertise-card, .project-card-3d').forEach(el => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });

    console.log('3D disabled - showing fallback UI');
  }

  // ========================================
  // HERO 3D SCENE
  // ========================================

  function initHeroScene() {
    const THREE = state.three;
    const container = document.getElementById('hero-3d-container');
    if (!container) return false;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    try {
      state.heroScene = new THREE.Scene();

      state.heroCamera = new THREE.PerspectiveCamera(50, width / height, 1, 2000);
      state.heroCamera.position.z = 500;

      state.heroRenderer = new THREE.WebGLRenderer({ 
        alpha: true, 
        antialias: true,
        powerPreference: 'high-performance'
      });
      state.heroRenderer.setSize(width, height);
      state.heroRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      state.heroRenderer.setAnimationLoop(null); // We handle loop manually
      container.appendChild(state.heroRenderer.domElement);

      const colors = getThemeColors();
      const particleCount = state.isMobile ? CONFIG.performance.maxParticlesMobile : CONFIG.hero.particleCount;

      // Particles geometry
      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(particleCount * 3);
      const sizes = new Float32Array(particleCount);
      const alphas = new Float32Array(particleCount);
      const velocities = new Float32Array(particleCount * 3);
      const hues = new Float32Array(particleCount);

      for (let i = 0; i < particleCount; i++) {
        const radius = 150 + Math.random() * 200;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = radius * Math.cos(phi);
        
        sizes[i] = 1 + Math.random() * 3;
        alphas[i] = 0.3 + Math.random() * 0.7;
        velocities[i * 3] = (Math.random() - 0.5) * 0.3;
        velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.3;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
        hues[i] = Math.random();
      }

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
      geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
      geometry.setAttribute('hue', new THREE.BufferAttribute(hues, 1));

      // Shader material
      const particleMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMouse: { value: new THREE.Vector2(0, 0) },
          uPrimaryColor: { value: new THREE.Color(colors.primary) },
          uSecondaryColor: { value: new THREE.Color(colors.secondary) },
          uAccentColor: { value: new THREE.Color(colors.accent) },
          uPixelRatio: { value: state.heroRenderer.getPixelRatio() },
        },
        vertexShader: `
          attribute float size;
          attribute float alpha;
          attribute vec3 velocity;
          attribute float hue;
          uniform float uTime;
          uniform vec2 uMouse;
          uniform float uPixelRatio;
          varying float vAlpha;
          varying float vHue;
          varying vec3 vPosition;
          void main() {
            vAlpha = alpha;
            vHue = hue;
            vPosition = position;
            
            vec3 pos = position;
            
            // Mouse influence
            float mouseDist = length(vec2(position.x - uMouse.x * 200.0, position.y + uMouse.y * 200.0));
            float mouseForce = smoothstep(0.0, 300.0, mouseDist);
            pos.x += velocity.x * uTime * 50.0 + sin(uTime * 0.5 + hue * 10.0) * 10.0 * (1.0 - mouseForce);
            pos.y += velocity.y * uTime * 50.0 + cos(uTime * 0.3 + hue * 10.0) * 10.0 * (1.0 - mouseForce);
            pos.z += velocity.z * uTime * 50.0;
            
            // Slow rotation
            float rotAngle = uTime * 0.02;
            float c = cos(rotAngle);
            float s = sin(rotAngle);
            mat3 rotY = mat3(c, 0, s, 0, 1, 0, -s, 0, c);
            pos = rotY * pos;
            
            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = size * uPixelRatio * (300.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uPrimaryColor;
          uniform vec3 uSecondaryColor;
          uniform vec3 uAccentColor;
          varying float vAlpha;
          varying float vHue;
          varying vec3 vPosition;
          void main() {
            float dist = length(gl_PointCoord - 0.5);
            if (dist > 0.5) discard;
            
            float alpha = smoothstep(0.5, 0.0, dist) * vAlpha;
            vec3 color = mix(uPrimaryColor, uSecondaryColor, vHue);
            color = mix(color, uAccentColor, sin(vPosition.z * 0.01) * 0.5 + 0.5);
            
            gl_FragColor = vec4(color, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      state.heroParticles = new THREE.Points(geometry, particleMaterial);
      state.heroScene.add(state.heroParticles);

      // Connection lines (simplified for performance)
      const lineGeometry = new THREE.BufferGeometry();
      const linePositions = [];
      const lineColors = [];
      const positionsArray = geometry.attributes.position.array;
      const connectionCount = Math.min(2000, particleCount);
      
      for (let i = 0; i < connectionCount; i++) {
        const idx1 = Math.floor(Math.random() * particleCount);
        const idx2 = Math.floor(Math.random() * particleCount);
        
        if (idx1 !== idx2) {
          const dx = positionsArray[idx1 * 3] - positionsArray[idx2 * 3];
          const dy = positionsArray[idx1 * 3 + 1] - positionsArray[idx2 * 3 + 1];
          const dz = positionsArray[idx1 * 3 + 2] - positionsArray[idx2 * 3 + 2];
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          
          if (dist < CONFIG.hero.connectionDistance) {
            linePositions.push(
              positionsArray[idx1 * 3], positionsArray[idx1 * 3 + 1], positionsArray[idx1 * 3 + 2],
              positionsArray[idx2 * 3], positionsArray[idx2 * 3 + 1], positionsArray[idx2 * 3 + 2]
            );
            
            const alpha = (1 - dist / CONFIG.hero.connectionDistance) * 0.2;
            const c1 = new THREE.Color(colors.primary);
            const c2 = new THREE.Color(colors.secondary);
            lineColors.push(c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
          }
        }
      }

      lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
      lineGeometry.setAttribute('color', new THREE.Float32BufferAttribute(lineColors, 3));

      const lineMaterial = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      state.heroLines = new THREE.LineSegments(lineGeometry, lineMaterial);
      state.heroScene.add(state.heroLines);

      // Lights
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
      state.heroScene.add(ambientLight);

      const pointLight1 = new THREE.PointLight(colors.primary, 1, 500);
      pointLight1.position.set(200, 200, 200);
      state.heroScene.add(pointLight1);

      const pointLight2 = new THREE.PointLight(colors.secondary, 1, 500);
      pointLight2.position.set(-200, -200, -200);
      state.heroScene.add(pointLight2);

      // Resize handler
      window.addEventListener('resize', onHeroResize);
      
      return true;
    } catch (e) {
      console.error('Hero scene init failed:', e);
      return false;
    }
  }

  function onHeroResize() {
    if (!state.heroRenderer || !state.heroCamera) return;
    const container = document.getElementById('hero-3d-container');
    if (!container) return;
    
    const width = container.clientWidth;
    const height = container.clientHeight;
    state.heroCamera.aspect = width / height;
    state.heroCamera.updateProjectionMatrix();
    state.heroRenderer.setSize(width, height);
    state.heroRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    if (state.heroParticles && state.heroParticles.material.uniforms) {
      state.heroParticles.material.uniforms.uPixelRatio.value = state.heroRenderer.getPixelRatio();
    }
  }

  // ========================================
  // ABOUT 3D SCENE (TORUS KNOT)
  // ========================================

  function initAboutScene() {
    const THREE = state.three;
    const container = document.getElementById('about-3d-container');
    if (!container) return false;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 400;

    try {
      state.aboutScene = new THREE.Scene();

      state.aboutCamera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      state.aboutCamera.position.z = 5;

      state.aboutRenderer = new THREE.WebGLRenderer({ 
        alpha: true, 
        antialias: true,
        powerPreference: 'high-performance'
      });
      state.aboutRenderer.setSize(width, height);
      state.aboutRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(state.aboutRenderer.domElement);

      const colors = getThemeColors();

      const geometry = new THREE.TorusKnotGeometry(
        CONFIG.about.torusKnotRadius,
        CONFIG.about.tubeRadius,
        CONFIG.about.tubularSegments,
        CONFIG.about.radialSegments,
        CONFIG.about.p,
        CONFIG.about.q
      );

      const material = new THREE.MeshPhysicalMaterial({
        color: colors.primary,
        metalness: 0.3,
        roughness: 0.2,
        clearcoat: 0.5,
        clearcoatRoughness: 0.1,
        transmission: 0.1,
        thickness: 0.5,
        ior: 1.3,
      });

      state.aboutMesh = new THREE.Mesh(geometry, material);
      state.aboutScene.add(state.aboutMesh);

      // Wireframe
      const wireGeometry = new THREE.WireframeGeometry(geometry);
      const wireMaterial = new THREE.LineBasicMaterial({
        color: colors.accent,
        transparent: true,
        opacity: 0.3,
      });
      const wireframe = new THREE.LineSegments(wireGeometry, wireMaterial);
      state.aboutMesh.add(wireframe);

      // Particle ring
      const ringGeometry = new THREE.BufferGeometry();
      const ringCount = 300;
      const ringPositions = new Float32Array(ringCount * 3);
      const ringSizes = new Float32Array(ringCount);
      const ringPhases = new Float32Array(ringCount);

      for (let i = 0; i < ringCount; i++) {
        const angle = (i / ringCount) * Math.PI * 2;
        const radius = 4 + Math.random() * 1.5;
        const height = (Math.random() - 0.5) * 3;
        
        ringPositions[i * 3] = Math.cos(angle) * radius;
        ringPositions[i * 3 + 1] = height;
        ringPositions[i * 3 + 2] = Math.sin(angle) * radius;
        ringSizes[i] = 0.5 + Math.random() * 1.5;
        ringPhases[i] = Math.random() * Math.PI * 2;
      }

      ringGeometry.setAttribute('position', new THREE.BufferAttribute(ringPositions, 3));
      ringGeometry.setAttribute('size', new THREE.BufferAttribute(ringSizes, 1));
      ringGeometry.setAttribute('phase', new THREE.BufferAttribute(ringPhases, 1));

      const ringMaterial = new THREE.PointsMaterial({
        color: colors.accent,
        size: 1,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });

      const ringParticles = new THREE.Points(ringGeometry, ringMaterial);
      state.aboutMesh.add(ringParticles);
      state.aboutMesh.userData.ringParticles = ringParticles;

      // Lights
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      state.aboutScene.add(ambientLight);

      const dirLight1 = new THREE.DirectionalLight(0xffffff, 1);
      dirLight1.position.set(5, 5, 5);
      state.aboutScene.add(dirLight1);

      const dirLight2 = new THREE.DirectionalLight(colors.primary, 0.5);
      dirLight2.position.set(-5, -5, -5);
      state.aboutScene.add(dirLight2);

      const rimLight1 = new THREE.PointLight(colors.primary, 2, 10);
      rimLight1.position.set(6, 0, 0);
      state.aboutScene.add(rimLight1);

      const rimLight2 = new THREE.PointLight(colors.secondary, 2, 10);
      rimLight2.position.set(-6, 0, 0);
      state.aboutScene.add(rimLight2);

      window.addEventListener('resize', onAboutResize);
      
      return true;
    } catch (e) {
      console.error('About scene init failed:', e);
      return false;
    }
  }

  function onAboutResize() {
    if (!state.aboutRenderer || !state.aboutCamera) return;
    const container = document.getElementById('about-3d-container');
    if (!container) return;
    
    const width = container.clientWidth;
    const height = container.clientHeight;
    state.aboutCamera.aspect = width / height;
    state.aboutCamera.updateProjectionMatrix();
    state.aboutRenderer.setSize(width, height);
    state.aboutRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  // ========================================
  // TECH CLOUD (DOM-based, no Three.js needed)
  // ========================================

  const TECH_STACK = [
    { name: 'Python', color: 0x3776AB },
    { name: 'PyTorch', color: 0xEE4C2C },
    { name: 'TensorFlow', color: 0xFF6F00 },
    { name: 'Scikit-learn', color: 0xF7931E },
    { name: 'Pandas', color: 0x150458 },
    { name: 'NumPy', color: 0x013243 },
    { name: 'SQL', color: 0x4479A1 },
    { name: 'Docker', color: 0x2496ED },
    { name: 'AWS', color: 0xFF9900 },
    { name: 'Git', color: 0xF05032 },
    { name: 'FastAPI', color: 0x009688 },
    { name: 'Streamlit', color: 0xFF4B4B },
    { name: 'Plotly', color: 0x3F4F75 },
    { name: 'Dash', color: 0x0068B3 },
    { name: 'Tableau', color: 0xE97627 },
    { name: 'Power BI', color: 0xF2C811 },
    { name: 'Transformers', color: 0xFFC107 },
    { name: 'BERT', color: 0xF9AB00 },
    { name: 'CUDA', color: 0x76B900 },
    { name: 'ONNX', color: 0x005CED },
  ];

  function initTechCloud() {
    const container = document.getElementById('tech-cloud');
    if (!container) return;

    TECH_STACK.forEach((tech, index) => {
      const item = document.createElement('div');
      item.className = 'tech-item';
      const colorHex = '#' + tech.color.toString(16).padStart(6, '0');
      item.style.setProperty('--tech-color', colorHex);
      item.innerHTML = `
        <div class="tech-icon" style="background: ${colorHex}; width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; color: white;">
          ${tech.name.charAt(0)}${tech.name.charAt(1) || ''}
        </div>
        <span>${tech.name}</span>
      `;
      
      item.addEventListener('mouseenter', () => {
        item.style.transform = 'translateY(-8px) scale(1.1)';
        item.style.boxShadow = `0 20px 40px rgba(${hexToRgb(tech.color).join(',')}, 0.3)`;
        item.style.borderColor = colorHex;
        item.style.zIndex = '100';
      });
      
      item.addEventListener('mouseleave', () => {
        item.style.transform = '';
        item.style.boxShadow = '';
        item.style.borderColor = '';
        item.style.zIndex = '';
      });
      
      container.appendChild(item);
      state.techItems = state.techItems || [];
      state.techItems.push({ element: item, data: tech, index });
    });

    positionTechItems();
    animateTechCloud();
  }

  function positionTechItems() {
    if (!state.techItems) return;
    const radius = state.isMobile ? 160 : 220;
    
    state.techItems.forEach((item, index) => {
      const phi = Math.acos(1 - 2 * (index + 0.5) / state.techItems.length);
      const theta = Math.PI * (1 + Math.sqrt(5)) * (index + 0.5);
      
      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = radius * Math.cos(phi);
      
      item.originalPos = { x, y, z };
      item.currentPos = { x, y, z };
      item.targetPos = { x, y, z };
      
      updateItemTransform(item);
    });
  }

  function updateItemTransform(item) {
    const { x, y, z } = item.currentPos;
    const scale = clamp(0.5 + (z + 220) / 440 * 0.8, 0.5, 1.3);
    const opacity = clamp(0.4 + (z + 220) / 440 * 0.6, 0.4, 1);
    
    item.element.style.transform = `translate3d(${x}px, ${y}px, ${z}px) scale(${scale})`;
    item.element.style.opacity = opacity;
    item.element.style.zIndex = Math.round((z + 220) * 2);
  }

  function animateTechCloud() {
    if (state.prefersReducedMotion || !state.techItems) return;
    
    const animate = () => {
      const time = performance.now() * 0.0003;
      
      state.techItems.forEach((item, index) => {
        const { x, y, z } = item.originalPos;
        const cos = Math.cos(time);
        const sin = Math.sin(time);
        
        item.targetPos.x = x * cos - z * sin;
        item.targetPos.z = x * sin + z * cos;
        item.targetPos.y = y + Math.sin(time * 0.7 + index * 0.5) * 10;
        
        item.currentPos.x = lerp(item.currentPos.x, item.targetPos.x, 0.05);
        item.currentPos.y = lerp(item.currentPos.y, item.targetPos.y, 0.05);
        item.currentPos.z = lerp(item.currentPos.z, item.targetPos.z, 0.05);
        
        updateItemTransform(item);
      });
      
      requestAnimationFrame(animate);
    };
    animate();
  }

  // ========================================
  // CTA 3D SCENE
  // ========================================

  function initCtaScene() {
    const THREE = state.three;
    const container = document.getElementById('cta-3d-container');
    if (!container) return false;

    const width = container.clientWidth || 800;
    const height = 400;

    try {
      state.ctaScene = new THREE.Scene();

      state.ctaCamera = new THREE.PerspectiveCamera(50, width / height, 1, 1000);
      state.ctaCamera.position.z = 15;

      state.ctaRenderer = new THREE.WebGLRenderer({ 
        alpha: true, 
        antialias: true,
        powerPreference: 'high-performance'
      });
      state.ctaRenderer.setSize(width, height);
      state.ctaRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(state.ctaRenderer.domElement);

      const colors = getThemeColors();
      const count = CONFIG.cta.particleCount;

      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const colorsArray = new Float32Array(count * 3);
      const phases = new Float32Array(count);
      const velocities = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        const radius = CONFIG.cta.sphereRadius * (0.5 + Math.random() * 0.5);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = radius * Math.cos(phi);
        
        sizes[i] = 0.5 + Math.random() * 1.5;
        phases[i] = Math.random() * Math.PI * 2;
        
        const mix = Math.random();
        const c1 = new THREE.Color(colors.primary);
        const c2 = new THREE.Color(colors.secondary);
        const c = c1.clone().lerp(c2, mix);
        colorsArray[i * 3] = c.r;
        colorsArray[i * 3 + 1] = c.g;
        colorsArray[i * 3 + 2] = c.b;
        
        velocities[i * 3] = (Math.random() - 0.5) * 0.02;
        velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.02;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;
      }

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('color', new THREE.BufferAttribute(colorsArray, 3));
      geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
      geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

      const material = new THREE.PointsMaterial({
        size: 1,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });

      state.ctaParticles = new THREE.Points(geometry, material);
      state.ctaScene.add(state.ctaParticles);

      // Central glow sphere
      const glowGeometry = new THREE.SphereGeometry(2, 32, 32);
      const glowMaterial = new THREE.MeshBasicMaterial({
        color: colors.primary,
        transparent: true,
        opacity: 0.1,
        side: THREE.BackSide,
      });
      const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
      state.ctaScene.add(glowMesh);
      state.ctaScene.userData.glowMesh = glowMesh;

      // Pulse rings
      state.ctaScene.userData.rings = [];
      for (let i = 0; i < 3; i++) {
        const ringGeometry = new THREE.RingGeometry(3 + i * 1.5, 3.2 + i * 1.5, 64);
        const ringMaterial = new THREE.MeshBasicMaterial({
          color: colors.accent,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.rotation.x = -Math.PI / 2;
        ring.userData.initialRadius = 3 + i * 1.5;
        ring.userData.speed = 0.3 + i * 0.1;
        state.ctaScene.add(ring);
        state.ctaScene.userData.rings.push(ring);
      }

      // Lights
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
      state.ctaScene.add(ambientLight);

      const pointLight = new THREE.PointLight(colors.primary, 2, 30);
      pointLight.position.set(0, 0, 0);
      state.ctaScene.add(pointLight);

      window.addEventListener('resize', onCtaResize);
      
      return true;
    } catch (e) {
      console.error('CTA scene init failed:', e);
      return false;
    }
  }

  function onCtaResize() {
    if (!state.ctaRenderer || !state.ctaCamera) return;
    const container = document.getElementById('cta-3d-container');
    if (!container) return;
    
    const width = container.clientWidth;
    const height = 400;
    state.ctaCamera.aspect = width / height;
    state.ctaCamera.updateProjectionMatrix();
    state.ctaRenderer.setSize(width, height);
    state.ctaRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  // ========================================
  // ANIMATION LOOPS
  // ========================================

  function animateHero(time) {
    if (!state.heroScene || !state.heroRenderer || state.prefersReducedMotion) return;
    
    const delta = (time - state.lastTime) * 0.001;
    
    if (state.heroParticles && state.heroParticles.material.uniforms) {
      state.heroParticles.material.uniforms.uTime.value = time * 0.001;
      state.heroParticles.material.uniforms.uMouse.value.x = lerp(
        state.heroParticles.material.uniforms.uMouse.value.x, 
        state.mouse.x, 
        0.05
      );
      state.heroParticles.material.uniforms.uMouse.value.y = lerp(
        state.heroParticles.material.uniforms.uMouse.value.y, 
        state.mouse.y, 
        0.05
      );
    }
    
    if (state.heroLines) {
      state.heroLines.rotation.y += CONFIG.hero.rotationSpeed * delta * 60;
      state.heroLines.rotation.x += CONFIG.hero.rotationSpeed * 0.5 * delta * 60;
    }
    
    if (state.heroParticles) {
      state.heroParticles.rotation.y += CONFIG.hero.rotationSpeed * delta * 60;
      state.heroParticles.rotation.x += CONFIG.hero.rotationSpeed * 0.3 * delta * 60;
    }
    
    state.heroRenderer.render(state.heroScene, state.heroCamera);
  }

  function animateAbout(time) {
    if (!state.aboutScene || !state.aboutRenderer || state.prefersReducedMotion) return;
    
    const t = time * 0.001;
    
    if (state.aboutMesh) {
      state.aboutMesh.rotation.x += 0.002;
      state.aboutMesh.rotation.y += 0.003;
      state.aboutMesh.position.y = Math.sin(t * 0.5) * 0.1;
      
      const ringParticles = state.aboutMesh.userData.ringParticles;
      if (ringParticles && ringParticles.geometry.attributes.position) {
        const positions = ringParticles.geometry.attributes.position.array;
        const phases = ringParticles.geometry.attributes.phase.array;
        
        for (let i = 0; i < positions.length / 3; i++) {
          const phase = phases[i] + t * 0.5;
          const radius = 4 + Math.sin(phase) * 1.5;
          const angle = (i / (positions.length / 3)) * Math.PI * 2 + t * 0.2;
          
          positions[i * 3] = Math.cos(angle) * radius;
          positions[i * 3 + 2] = Math.sin(angle) * radius;
          positions[i * 3 + 1] = Math.sin(phase * 2) * 1.5;
        }
        
        ringParticles.geometry.attributes.position.needsUpdate = true;
        ringParticles.rotation.y += 0.001;
      }
    }
    
    state.aboutRenderer.render(state.aboutScene, state.aboutCamera);
  }

  function animateCta(time) {
    if (!state.ctaScene || !state.ctaRenderer || state.prefersReducedMotion) return;
    
    const t = time * 0.001;
    
    if (state.ctaParticles) {
      state.ctaParticles.rotation.y += 0.001;
      state.ctaParticles.rotation.x += 0.0005;
      
      const positions = state.ctaParticles.geometry.attributes.position.array;
      const phases = state.ctaParticles.geometry.attributes.phase.array;
      const velocities = state.ctaParticles.geometry.attributes.velocity.array;
      
      for (let i = 0; i < positions.length / 3; i++) {
        const phase = phases[i] + t * CONFIG.cta.pulseSpeed;
        const pulse = Math.sin(phase) * 0.1 + 1;
        
        positions[i * 3] *= pulse;
        positions[i * 3 + 1] *= pulse;
        positions[i * 3 + 2] *= pulse;
        
        positions[i * 3] += velocities[i * 3];
        positions[i * 3 + 1] += velocities[i * 3 + 1];
        positions[i * 3 + 2] += velocities[i * 3 + 2];
        
        const dist = Math.sqrt(
          positions[i * 3] ** 2 + 
          positions[i * 3 + 1] ** 2 + 
          positions[i * 3 + 2] ** 2
        );
        if (dist > CONFIG.cta.sphereRadius * 1.5) {
          positions[i * 3] *= 0.95;
          positions[i * 3 + 1] *= 0.95;
          positions[i * 3 + 2] *= 0.95;
        }
      }
      
      state.ctaParticles.geometry.attributes.position.needsUpdate = true;
    }
    
    const glowMesh = state.ctaScene.userData?.glowMesh;
    if (glowMesh) {
      const scale = 1 + Math.sin(t * 2) * 0.1;
      glowMesh.scale.setScalar(scale);
      glowMesh.material.opacity = 0.05 + Math.sin(t * 2) * 0.05;
    }
    
    const rings = state.ctaScene.userData?.rings;
    if (rings) {
      rings.forEach((ring, i) => {
        const speed = ring.userData.speed;
        const radius = ring.userData.initialRadius + Math.sin(t * speed + i) * 1;
        ring.scale.setScalar(radius / ring.userData.initialRadius);
        ring.material.opacity = 0.05 + Math.sin(t * speed + i) * 0.1;
      });
    }
    
    state.ctaRenderer.render(state.ctaScene, state.ctaCamera);
  }

  function animationLoop(time) {
    state.lastTime = time;
    
    animateHero(time);
    animateAbout(time);
    animateCta(time);
    
    state.animationId = requestAnimationFrame(animationLoop);
  }

  // ========================================
  // SCROLL ANIMATIONS
  // ========================================

  function initScrollAnimations() {
    const observerOptions = {
      root: null,
      rootMargin: '0px 0px -100px 0px',
      threshold: 0.1,
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          
          const children = entry.target.querySelectorAll('.reveal, .reveal-left, .reveal-right');
          children.forEach((child, index) => {
            child.style.transitionDelay = `${index * 0.1}s`;
            child.classList.add('active');
          });
        }
      });
    }, observerOptions);

    document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .section-3d').forEach(el => {
      observer.observe(el);
    });

    addRevealClasses();
  }

  function addRevealClasses() {
    document.querySelectorAll('.expertise-card').forEach((card, index) => {
      card.classList.add('reveal');
      card.classList.add(`delay-${(index % 6) + 1}`);
    });

    document.querySelectorAll('.project-card-3d').forEach((card, index) => {
      card.classList.add('reveal');
      card.classList.add(`delay-${(index % 6) + 1}`);
    });

    const aboutContent = document.querySelector('.about-content');
    const aboutVisual = document.querySelector('.about-visual');
    if (aboutContent) aboutContent.classList.add('reveal-left');
    if (aboutVisual) aboutVisual.classList.add('reveal-right');

    document.querySelectorAll('.tech-item').forEach((item, index) => {
      item.classList.add('reveal');
      item.classList.add(`delay-${(index % 6) + 1}`);
    });

    const ctaText = document.querySelector('.cta-text');
    if (ctaText) ctaText.classList.add('reveal');
  }

  // ========================================
  // COUNTER ANIMATION
  // ========================================

  function initCounters() {
    const counters = document.querySelectorAll('.stat-number[data-target]');
    
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const counter = entry.target;
          const target = parseInt(counter.dataset.target, 10);
          const duration = 2000;
          const startTime = performance.now();
          
          const animateCounter = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(target * eased);
            counter.textContent = current;
            
            if (progress < 1) {
              requestAnimationFrame(animateCounter);
            }
          };
          
          requestAnimationFrame(animateCounter);
          counterObserver.unobserve(counter);
        }
      });
    }, { threshold: 0.5 });

    counters.forEach(counter => counterObserver.observe(counter));
  }

  // ========================================
  // MOUSE TRACKING
  // ========================================

  function initMouseTracking() {
    document.addEventListener('mousemove', (e) => {
      state.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      state.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    document.addEventListener('touchmove', (e) => {
      if (e.touches[0]) {
        state.mouse.x = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
        state.mouse.y = -(e.touches[0].clientY / window.innerHeight) * 2 + 1;
      }
    }, { passive: true });
  }

  // ========================================
  // THEME HANDLING
  // ========================================

  function initThemeHandling() {
    // Listen for custom themechange event from script.js
    window.addEventListener('themechange', (e) => {
      state.theme = e.detail?.theme || document.body.getAttribute('data-theme') || 'light';
      updateSceneColors();
    });
    
    // Fallback: MutationObserver
    const observer = new MutationObserver((mutations) => {
      mutations.forEach(mutation => {
        if (mutation.attributeName === 'data-theme') {
          state.theme = document.body.getAttribute('data-theme') || 'light';
          updateSceneColors();
        }
      });
    });

    observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    
    // Initialize state.theme from current DOM
    state.theme = document.body.getAttribute('data-theme') || 'light';
  }

  function updateSceneColors() {
    const colors = getThemeColors();
    
    if (state.heroParticles && state.heroParticles.material.uniforms) {
      state.heroParticles.material.uniforms.uPrimaryColor.value.setHex(colors.primary);
      state.heroParticles.material.uniforms.uSecondaryColor.value.setHex(colors.secondary);
      state.heroParticles.material.uniforms.uAccentColor.value.setHex(colors.accent);
    }
    
    if (state.heroLines && state.heroLines.material) {
      state.heroLines.material.color.setHex(colors.primary);
    }
    
    if (state.aboutMesh && state.aboutMesh.material) {
      state.aboutMesh.material.color.setHex(colors.primary);
    }
    
    const glowMesh = state.ctaScene?.userData?.glowMesh;
    if (glowMesh) glowMesh.material.color.setHex(colors.primary);
  }

  // ========================================
  // PARTICLE BACKGROUND (Canvas 2D)
  // ========================================

  function initParticleBackground() {
    if (state.prefersReducedMotion || state.isMobile) return;
    
    const canvas = document.getElementById('particles-canvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    let particles = [];
    let animationId = null;
    
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    
    function createParticles() {
      particles = [];
      const count = Math.min(80, Math.floor(window.innerWidth * window.innerHeight / 20000));
      
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          radius: 1 + Math.random() * 2,
          alpha: 0.1 + Math.random() * 0.3,
        });
      }
    }
    
    function getColors() {
      const isDark = state.theme === 'dark';
      return {
        particle: isDark ? '56, 189, 248' : '79, 70, 229',
        line: isDark ? '56, 189, 248' : '79, 70, 229',
      };
    }
    
    function animate() {
      const colors = getColors();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${colors.particle}, ${p.alpha})`;
        ctx.fill();
      });
      
      ctx.strokeStyle = `rgba(${colors.line}, 0.05)`;
      ctx.lineWidth = 0.5;
      
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 150) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
      
      animationId = requestAnimationFrame(animate);
    }
    
    resize();
    createParticles();
    animate();
    
    window.addEventListener('resize', () => {
      resize();
      createParticles();
    });
  }

  // ========================================
  // CONTENT INJECTION
  // ========================================

  const EXPERTISE_DATA = [
    {
      title: 'Machine Learning',
      description: 'Designing and deploying end-to-end ML pipelines. Expert in Scikit-learn, PyTorch, and TensorFlow for production systems.',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`,
      tags: ['Supervised Learning', 'Unsupervised Learning', 'Model Deployment', 'MLOps', 'Feature Engineering'],
    },
    {
      title: 'Deep Learning',
      description: 'Architecting neural networks for computer vision, NLP, and predictive modeling. CNN, RNN, Transformer implementations.',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`,
      tags: ['CNN', 'RNN/LSTM', 'Transformers', 'Transfer Learning', 'Model Optimization'],
    },
    {
      title: 'Data Analysis & Viz',
      description: 'Extracting insights from complex datasets. SQL, Pandas, and BI tools like PowerBI and Tableau for actionable intelligence.',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
      tags: ['Statistical Analysis', 'Data Visualization', 'Dashboard Design', 'ETL Pipelines', 'Business Intelligence'],
    },
    {
      title: 'NLP & Generative AI',
      description: 'Natural language processing, semantic search, and fine-tuning transformer models. BERT, GPT, and custom LLM applications.',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
      tags: ['Transformer Models', 'Text Classification', 'Semantic Search', 'Fine-tuning', 'Prompt Engineering'],
    },
  ];

  const PROJECTS_DATA = [
    {
      title: 'Film-Anbefalingssystem (Hybrid AI)',
      image: 'images/filmanbefaling.png',
      description: 'Intelligent movie recommendation system combining BERT-based content filtering with Collaborative Filtering (SVD) for personalized suggestions. Built dynamically with a 32M movie dataset and real-time TMDB API integration.',
      tags: ['Python', 'PyTorch', 'Streamlit', 'Transformers', 'NLP'],
      demoUrl: 'https://film-recommend.streamlit.app/',
      githubUrl: 'https://github.com/SimenA89/film-anbefalingssystem',
    },
    {
      title: 'DataTrendz Analytics',
      image: 'images/DataTrendz.jpg',
      description: 'Dual-focus analytics tool merging football analytics and Amazon bestseller trends. Enhances decision-making in sports and publishing with interactive, deep-dive data visualizations.',
      tags: ['Tableau', 'Power BI', 'Data Viz'],
      demoUrl: null,
      githubUrl: 'https://github.com/SimenA89/DataTrendz',
    },
    {
      title: 'NeuroNet Image Classifier',
      image: 'images/NeuroNetClassifier.png',
      description: 'Deep learning model for computer vision classification using advanced convolutional neural networks. Tuned for high accuracy across various complex image datasets.',
      tags: ['Deep Learning', 'TensorFlow', 'Keras'],
      demoUrl: null,
      githubUrl: 'https://github.com/SimenA89/NeuroNetClassifier',
    },
  ];

  function injectExpertiseCards() {
    const grid = document.getElementById('expertise-grid');
    if (!grid) return;
    
    grid.innerHTML = EXPERTISE_DATA.map((item, index) => `
      <article class="expertise-card" style="transition-delay: ${index * 100}ms">
        <div class="expertise-icon">${item.icon}</div>
        <h3>${item.title}</h3>
        <p>${item.description}</p>
        <div class="expertise-tags">
          ${item.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
        </div>
      </article>
    `).join('');
  }

  function injectProjectCards() {
    const carousel = document.getElementById('projects-carousel');
    if (!carousel) return;
    
    carousel.innerHTML = PROJECTS_DATA.map((project, index) => `
      <article class="project-card-3d" style="transition-delay: ${index * 100}ms">
        <img src="${project.image}" alt="${project.title}" class="project-image" loading="lazy">
        <div class="project-content">
          <div class="project-tags">
            ${project.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
          </div>
          <h3>${project.title}</h3>
          <p>${project.description}</p>
          <div class="button-group">
            ${project.demoUrl ? `<a href="${project.demoUrl}" target="_blank" class="button primary">Live Demo</a>` : ''}
            <a href="${project.githubUrl}" target="_blank" class="button outline">GitHub</a>
          </div>
        </div>
      </article>
    `).join('');
  }

  // ========================================
  // MAIN INITIALIZATION
  // ========================================

  async function init() {
    if (state.initialized) return;
    
    state.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    state.isMobile = window.innerWidth < 768;
    
    // Inject content first (works without 3D)
    injectExpertiseCards();
    injectProjectCards();
    
    // Initialize non-3D features immediately
    initScrollAnimations();
    initCounters();
    initMouseTracking();
    initThemeHandling();
    initTechCloud(); // DOM-based, no Three.js needed
    initParticleBackground(); // Canvas 2D, no Three.js needed
    
    // Try to load Three.js and init 3D scenes
    if (!state.prefersReducedMotion) {
      try {
        await loadThreeJS();
        
        const heroOk = initHeroScene();
        const aboutOk = initAboutScene();
        const ctaOk = initCtaScene();
        
        if (heroOk || aboutOk || ctaOk) {
          state.lastTime = performance.now();
          animationLoop(state.lastTime);
        } else {
          showFallbackUI();
        }
      } catch (e) {
        console.warn('3D initialization failed, showing fallback:', e.message);
        showFallbackUI();
      }
    } else {
      showFallbackUI();
    }
    
    // Handle resize
    let resizeTimeout;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        state.isMobile = window.innerWidth < 768;
        positionTechItems();
      }, 100);
    });
    
    state.initialized = true;
    document.body.classList.remove('loading');
  }

  // Cleanup on unload
  window.addEventListener('beforeunload', () => {
    if (state.animationId) {
      cancelAnimationFrame(state.animationId);
    }
    
    [state.heroRenderer, state.aboutRenderer, state.ctaRenderer].forEach(renderer => {
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss?.();
      }
    });
  });

  // Start when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();