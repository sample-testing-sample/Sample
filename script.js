/* ==========================================================================
   Applications Are Open — Who Wants to Date Me?
   Main Frontend Controller, Monotonic 24h Window, Flag Judge & Supabase API
   ========================================================================== */

(() => {
    'use strict';

    /* ----------------------------------------------------------------------
       1. SUPABASE CONFIGURATION
       SECURITY NOTE:
       - ONLY use your `sb_publishable_...` key here in public browser JS.
       - NEVER embed `sb_secret_...` in frontend code!
       - Paste your Project URL from Supabase -> Project Settings -> Data API.
       ---------------------------------------------------------------------- */
    const SUPABASE_CONFIG = {
        url: 'https://zzgoyyslpzfgddaxelmp.supabase.co',
        publishableKey: 'sb_publishable_NYc2mxv2uWrYq17GRh7qOw_KDXyF9fv',
        tableName: 'applications'
    };

    const STORAGE_KEYS = {
        draft: 'date_app_draft_v1',
        receipt: 'date_app_receipt_v1',
        submissionId: 'date_app_submission_uuid_v1',
        alertsMuted: 'date_app_alerts_muted_v2',
        adminSession: 'date_app_admin_session_v1',
        windowStart: 'date_app_window_start_v2',
        windowPeak: 'date_app_window_peak_v2',
        windowScheduleSeed: 'date_app_window_seed_v2'
    };

    const CHAPTER_TITLES = [
        'Chapter I of V \u2014 The Essentials',
        'Chapter II of V \u2014 Story, Intuition & Taste',
        'Chapter III of V \u2014 Ambition, Love & Conflict',
        'Chapter IV of V \u2014 Standards, Care & Chaos',
        'Chapter V of V \u2014 Closing Pitch & Privacy'
    ];

    const FLAG_SCENARIOS = [
        {
            text: '\u201cSays \u2018I\u2019m not hungry\u2019 when ordering, then casually claims 40% of your fries.\u201d',
            green: 'Bold diplomacy. Honestly adorable \u2014 I already ordered an extra side for us.',
            red: 'A firm boundary! Respectable. Your plate remains sovereign territory.'
        },
        {
            text: '\u201cSends 3-minute voice notes summarizing a minor grocery store inconvenience.\u201d',
            green: 'Certified green flag. Free daily podcast while driving? Elite tier.',
            red: 'Fair \u2014 concise bullet-point texters have a special place in my heart too.'
        },
        {
            text: '\u201cMakes a custom playlist before a road trip without telling you.\u201d',
            green: 'Instant shortlist material. Effort + good taste is undefeated.',
            red: 'Plot twist! Clearly you prefer total aux-cord surprise chaos.'
        },
        {
            text: '\u201cTakes 20 minutes to choose a movie, then falls asleep 12 minutes into it.\u201d',
            green: 'Peak cozy energy. I\u2019ll just cover you with a blanket and finish the plot.',
            red: 'Noted \u2014 we\u2019re locking in movie picks before 9 PM sharp.'
        }
    ];

    const ACTIVITY_MESSAGES = [
        'Someone just filed an application',
        'New relationship dossier sealed',
        'An applicant completed Chapter V',
        'New submission received for review'
    ];

    /* ----------------------------------------------------------------------
       2. STATE & HELPERS
       ---------------------------------------------------------------------- */
    const state = {
        currentStep: 0,
        isSubmitting: false,
        alertsMuted: localStorage.getItem(STORAGE_KEYS.alertsMuted) === 'true',
        activityTimer: null,
        flagIndex: 0,
        flagGreens: 0,
        adminSession: null,
        adminRows: []
    };

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    function escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function generateUuid() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    }

    function getOrCreateSubmissionId() {
        let id = localStorage.getItem(STORAGE_KEYS.submissionId);
        if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
            id = generateUuid();
            localStorage.setItem(STORAGE_KEYS.submissionId, id);
        }
        return id;
    }

    function resetSubmissionId() {
        const fresh = generateUuid();
        localStorage.setItem(STORAGE_KEYS.submissionId, fresh);
        return fresh;
    }

    function getBaseUrl() {
        return SUPABASE_CONFIG.url.replace(/\/+$/, '');
    }

    function isSupabaseConfigured() {
        const url = getBaseUrl();
        return (
            url.startsWith('https://') &&
            !url.includes('YOUR-PROJECT-ID') &&
            SUPABASE_CONFIG.publishableKey.startsWith('sb_publishable_')
        );
    }

    function formatDisplayDate(iso) {
        try {
            return new Intl.DateTimeFormat(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short'
            }).format(new Date(iso));
        } catch {
            return iso;
        }
    }

    /* ----------------------------------------------------------------------
       3. PRELOADER, TOP SCROLL LINE & POINTER SPOTLIGHT
       ---------------------------------------------------------------------- */
    function initPreloader() {
        const preloader = $('#editorial-preloader');
        const ring = $('#preloader-ring');
        const percentEl = $('#preloader-percent');
        const skipBtn = $('#preloader-skip');
        if (!preloader) return;

        const finishPreloader = () => {
            if (preloader.classList.contains('is-done')) return;
            preloader.classList.add('is-done');
            document.body.classList.remove('is-preloading');
            sessionStorage.setItem('date_app_seen_preloader', '1');
        };

        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReduced || sessionStorage.getItem('date_app_seen_preloader')) {
            finishPreloader();
            return;
        }

        skipBtn?.addEventListener('click', finishPreloader);

        const circumference = 515;
        const start = performance.now();
        const duration = 850;

        function tick(now) {
            const elapsed = now - start;
            const progress = Math.min(100, Math.round((elapsed / duration) * 100));
            if (percentEl) percentEl.textContent = `${progress}%`;
            if (ring) {
                ring.style.strokeDashoffset = String(circumference - (circumference * progress) / 100);
            }
            if (progress < 100) {
                requestAnimationFrame(tick);
            } else {
                setTimeout(finishPreloader, 150);
            }
        }

        requestAnimationFrame(tick);
    }

    function initMicroInteractions() {
        const topLine = $('#top-scroll-line');
        const updateScrollLine = () => {
            if (!topLine) return;
            const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
            const pct = maxScroll > 0 ? Math.min(100, (window.scrollY / maxScroll) * 100) : 0;
            topLine.style.width = `${pct.toFixed(2)}%`;
        };
        window.addEventListener('scroll', updateScrollLine, { passive: true });
        updateScrollLine();

        // Pointer spotlight on glass cards (desktop hover)
        if (window.matchMedia('(hover: hover)').matches) {
            $$('.spotlight-card').forEach((card) => {
                card.addEventListener('pointermove', (e) => {
                    const rect = card.getBoundingClientRect();
                    card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                    card.style.setProperty('--my', `${e.clientY - rect.top}px`);
                });
            });
        }
    }

    /* ----------------------------------------------------------------------
       4. AMBIENT FLOATING HEARTS & CELEBRATION CONFETTI CANVASES
       ---------------------------------------------------------------------- */
    function initAmbientCanvas() {
        const canvas = $('#ambient-canvas');
        if (!canvas) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let particles = [];
        let rafId = null;

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function createParticle(randomY = false) {
            const isHeart = Math.random() < 0.42;
            return {
                x: Math.random() * width,
                y: randomY ? Math.random() * height : height + 24,
                size: isHeart ? 5 + Math.random() * 7 : 1.5 + Math.random() * 3,
                speedY: 0.22 + Math.random() * 0.45,
                driftX: (Math.random() - 0.5) * 0.28,
                wobblePhase: Math.random() * Math.PI * 2,
                wobbleSpeed: 0.01 + Math.random() * 0.015,
                opacity: isHeart ? 0.12 + Math.random() * 0.16 : 0.16 + Math.random() * 0.22,
                isHeart,
                tone: Math.random() < 0.65 ? '180, 83, 100' : '198, 154, 116'
            };
        }

        function drawHeart(x, y, size, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.beginPath();
            const top = size * 0.3;
            ctx.moveTo(0, top);
            ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, top);
            ctx.bezierCurveTo(-size / 2, (size + top) / 2, 0, (size + top) / 1.15, 0, size);
            ctx.bezierCurveTo(0, (size + top) / 1.15, size / 2, (size + top) / 2, size / 2, top);
            ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, top);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
        }

        function seed() {
            const count = width < 640 ? 20 : 32;
            particles = Array.from({ length: count }, () => createParticle(true));
        }

        function render() {
            if (document.hidden) {
                rafId = requestAnimationFrame(render);
                return;
            }
            ctx.clearRect(0, 0, width, height);
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.wobblePhase += p.wobbleSpeed;
                p.y -= p.speedY;
                p.x += p.driftX + Math.sin(p.wobblePhase) * 0.22;

                if (p.y < -30) {
                    particles[i] = createParticle(false);
                    continue;
                }

                const color = `rgba(${p.tone}, ${p.opacity})`;
                if (p.isHeart) {
                    drawHeart(p.x, p.y, p.size, color);
                } else {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                    ctx.fillStyle = color;
                    ctx.fill();
                }
            }
            rafId = requestAnimationFrame(render);
        }

        resize();
        seed();
        render();
        window.addEventListener('resize', () => {
            resize();
            seed();
        });
        window.addEventListener('beforeunload', () => {
            if (rafId) cancelAnimationFrame(rafId);
        });
    }

    function launchCelebrationBurst() {
        const canvas = $('#celebration-canvas');
        if (!canvas) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const colors = ['#b45364', '#c69a74', '#e8a2ad', '#8d3848', '#f2c8b9'];
        const pieces = Array.from({ length: 72 }, () => {
            const angle = Math.random() * Math.PI * 2;
            const velocity = 4 + Math.random() * 8.5;
            return {
                x: width / 2,
                y: height * 0.42,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity - 4.5,
                size: 5 + Math.random() * 6,
                rotation: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 0.18,
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1,
                heart: Math.random() < 0.45
            };
        });

        function frame() {
            ctx.clearRect(0, 0, width, height);
            let alive = false;
            for (const p of pieces) {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.22;
                p.vx *= 0.985;
                p.rotation += p.spin;
                p.alpha -= 0.011;
                if (p.alpha <= 0) continue;
                alive = true;

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.fillStyle = p.color;

                if (p.heart) {
                    const s = p.size;
                    ctx.beginPath();
                    ctx.moveTo(0, s * 0.25);
                    ctx.bezierCurveTo(0, 0, -s * 0.5, 0, -s * 0.5, s * 0.25);
                    ctx.bezierCurveTo(-s * 0.5, s * 0.65, 0, s * 0.85, 0, s);
                    ctx.bezierCurveTo(0, s * 0.85, s * 0.5, s * 0.65, s * 0.5, s * 0.25);
                    ctx.bezierCurveTo(s * 0.5, 0, 0, 0, 0, s * 0.25);
                    ctx.fill();
                } else {
                    ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
                }
                ctx.restore();
            }
            if (alive) {
                requestAnimationFrame(frame);
            } else {
                ctx.clearRect(0, 0, width, height);
            }
        }
        requestAnimationFrame(frame);
    }

    /* ----------------------------------------------------------------------
       5. BRIEFING TABS, FAQ, MENU PICKER & FLAG JUDGE MINI-GAME
       ---------------------------------------------------------------------- */
    function initNavigationAndBriefing() {
        const revealEls = $$('.reveal-on-scroll');
        if ('IntersectionObserver' in window) {
            const revealObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('is-visible');
                            revealObserver.unobserve(entry.target);
                        }
                    });
                },
                { threshold: 0.12 }
            );
            revealEls.forEach((el) => revealObserver.observe(el));
        } else {
            revealEls.forEach((el) => el.classList.add('is-visible'));
        }

        const sections = $$('[data-section]');
        const railItems = $$('.rail-item');
        const railDots = $$('.rail-dot');
        const railFill = $('#rail-fill');
        const dotPositions = ['12.5%', '37.5%', '62.5%', '87.5%'];

        function setActiveSection(idx) {
            railItems.forEach((item, i) => item.classList.toggle('active', i === idx));
            railDots.forEach((dot, i) => dot.classList.toggle('active', i <= idx));
            if (railFill) railFill.style.width = dotPositions[idx] || '12.5%';
        }

        if ('IntersectionObserver' in window && sections.length) {
            const sectionObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            const name = entry.target.getAttribute('data-section');
                            const idx = ['hero', 'briefing', 'apply', 'activity'].indexOf(name);
                            if (idx >= 0) setActiveSection(idx);
                        }
                    });
                },
                { rootMargin: '-35% 0px -45% 0px' }
            );
            sections.forEach((sec) => sectionObserver.observe(sec));
        }

        // Tabs
        const tabs = $$('.editorial-tab');
        const panels = $$('.tab-panel');
        tabs.forEach((tab) => {
            tab.addEventListener('click', () => {
                const targetId = `tab-${tab.dataset.tab}`;
                tabs.forEach((t) => {
                    const active = t === tab;
                    t.classList.toggle('active', active);
                    t.setAttribute('aria-selected', String(active));
                });
                panels.forEach((p) => {
                    const show = p.id === targetId;
                    p.classList.toggle('active', show);
                    p.hidden = !show;
                });
            });
        });

        // Menu Idea pre-fill shortcut
        $$('.menu-pick-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idealField = $('#ideal_date');
                if (idealField) {
                    idealField.value = btn.dataset.dateIdea || '';
                    idealField.dispatchEvent(new Event('input', { bubbles: true }));
                }
                const original = btn.textContent;
                btn.textContent = 'Added to Ideal Date \u2713';
                setTimeout(() => {
                    btn.textContent = original;
                }, 1600);
                $('#apply')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });

        // Interactive Flag Judge
        const stepCounterEl = $('#flag-step-counter');
        const scenarioEl = $('#flag-scenario');
        const btnRowEl = $('#flag-btn-row');
        const verdictBoxEl = $('#flag-verdict');
        const verdictCopyEl = $('#flag-verdict-copy');
        const nextFlagBtn = $('#flag-next-btn');

        function renderFlagScenario() {
            if (!scenarioEl || !stepCounterEl || !btnRowEl || !verdictBoxEl) return;
            if (state.flagIndex >= FLAG_SCENARIOS.length) {
                stepCounterEl.textContent = 'Baseline Verdict Complete';
                scenarioEl.textContent = `You rated ${state.flagGreens} of ${FLAG_SCENARIOS.length} quirks as Green Flags. Honestly? Chemistry is looking promising.`;
                btnRowEl.hidden = true;
                verdictBoxEl.hidden = false;
                verdictCopyEl.textContent = 'Ready to make it official? Lock in your answers below.';
                nextFlagBtn.textContent = 'Replay Scenarios';
                return;
            }
            const item = FLAG_SCENARIOS[state.flagIndex];
            stepCounterEl.textContent = `Scenario ${state.flagIndex + 1} of ${FLAG_SCENARIOS.length}`;
            scenarioEl.textContent = item.text;
            btnRowEl.hidden = false;
            verdictBoxEl.hidden = true;
            nextFlagBtn.textContent = 'Next Scenario \u2192';
        }

        $$('.flag-vote-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const item = FLAG_SCENARIOS[state.flagIndex];
                if (!item) return;
                const isGreen = btn.dataset.vote === 'green';
                if (isGreen) state.flagGreens += 1;
                btnRowEl.hidden = true;
                verdictBoxEl.hidden = false;
                verdictCopyEl.textContent = isGreen ? item.green : item.red;
            });
        });

        nextFlagBtn?.addEventListener('click', () => {
            if (state.flagIndex >= FLAG_SCENARIOS.length) {
                state.flagIndex = 0;
                state.flagGreens = 0;
            } else {
                state.flagIndex += 1;
            }
            renderFlagScenario();
        });

        renderFlagScenario();

        // FAQ Accordion
        $$('.faq-trigger').forEach((btn) => {
            btn.addEventListener('click', () => {
                const item = btn.closest('.faq-item');
                if (!item) return;
                const willOpen = !item.classList.contains('open');
                $$('.faq-item').forEach((other) => {
                    other.classList.remove('open');
                    other.querySelector('.faq-trigger')?.setAttribute('aria-expanded', 'false');
                });
                if (willOpen) {
                    item.classList.add('open');
                    btn.setAttribute('aria-expanded', 'true');
                }
            });
        });
    }

    /* ----------------------------------------------------------------------
       6. MULTI-CHAPTER APPLICATION FORM, VALIDATION & KEEPSAKE PNG CARD
       ---------------------------------------------------------------------- */
    function initApplicationForm() {
        const form = $('#dating-application-form');
        if (!form) return;

        const steps = $$('.form-step', form);
        const chapterPills = $$('.chapter-pill');
        const prevBtn = $('#prev-step-btn');
        const nextBtn = $('#next-step-btn');
        const submitBtn = $('#submit-app-btn');
        const progressFill = $('#progress-fill');
        const progressBar = $('#form-progressbar');
        const progressLabel = $('#progress-step-label');
        const progressPercent = $('#progress-percent');
        const draftIndicator = $('#draft-indicator');
        const whyInput = $('#why_choose_you');
        const whyCounter = $('#why-char-counter');
        const howDetailInput = $('#how_we_met_detail');
        const hobbiesInput = $('#hobbies');
        const errorBanner = $('#form-error-banner');
        const errorTitle = $('#form-error-title');
        const errorMsg = $('#form-error-message');
        const dismissErrBtn = $('#dismiss-error-btn');
        const successPanel = $('#submission-success');
        const formProgressHeader = $('#form-progress-header');
        const alreadyBanner = $('#already-submitted-banner');

        let saveDraftTimer = null;

        // Quick-add hobby tags
        $$('.quick-tag').forEach((tagBtn) => {
            tagBtn.addEventListener('click', () => {
                if (!hobbiesInput) return;
                const hobby = tagBtn.dataset.hobby || '';
                const existing = hobbiesInput.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                if (!existing.some((x) => x.toLowerCase() === hobby.toLowerCase())) {
                    existing.push(hobby);
                    hobbiesInput.value = existing.join(', ');
                    hobbiesInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
            });
        });

        function showFormAlert(title, message) {
            if (!errorBanner) return;
            errorTitle.textContent = title;
            errorMsg.textContent = message;
            errorBanner.hidden = false;
            errorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function hideFormAlert() {
            if (errorBanner) errorBanner.hidden = true;
        }

        dismissErrBtn?.addEventListener('click', hideFormAlert);

        function clearFieldError(name) {
            const errEl = $(`#err-${name}`);
            if (errEl) errEl.textContent = '';
            const input = form.elements[name];
            if (input && input.classList) input.classList.remove('is-invalid');
        }

        function setFieldError(name, message) {
            const errEl = $(`#err-${name}`);
            if (errEl) errEl.textContent = message;
            const input = form.elements[name];
            if (input && input.classList) input.classList.add('is-invalid');
        }

        function getRadioValue(name) {
            const checked = form.querySelector(`input[name="${name}"]:checked`);
            return checked ? checked.value : '';
        }

        function collectFormData() {
            const howBase = getRadioValue('how_we_met');
            const howDetail = howDetailInput ? howDetailInput.value.trim() : '';
            const howCombined = (howBase === 'Other' && howDetail ? `Other: ${howDetail}` : howBase).slice(0, 60);
            const optionalTrim = (val, max) => {
                const s = val.trim();
                return s ? s.slice(0, max) : null;
            };

            return {
                name: form.full_name.value.trim().slice(0, 60),
                age: form.age.value.trim() ? Number(form.age.value.trim()) : null,
                gender: getRadioValue('gender').slice(0, 60) || null,
                contact: optionalTrim(form.contact_info.value, 120),

                how_known: howCombined,
                attraction: optionalTrim(form.what_attracted_you.value, 600),
                birthday: optionalTrim(form.guessed_birthday.value, 60),
                fav_food: optionalTrim(form.favorite_food.value, 120),
                fav_music: optionalTrim(form.favorite_music.value, 120),
                hobbies: optionalTrim(form.hobbies.value, 200),

                ambition: optionalTrim(form.biggest_ambition.value, 200),
                love_language: getRadioValue('love_language').slice(0, 60) || null,
                ideal_date: optionalTrim(form.ideal_date.value, 600),
                arguments: getRadioValue('argument_style').slice(0, 60) || null,
                loyalty: optionalTrim(form.loyalty_meaning.value, 600),

                boundaries: optionalTrim(form.boundaries.value, 600),
                dealbreakers: optionalTrim(form.dealbreakers.value, 600),
                expectations: optionalTrim(form.partner_expectations.value, 600),
                bad_day: optionalTrim(form.bad_day_support.value, 600),

                f_pizza: getRadioValue('compat_pizza').slice(0, 60) || null,
                f_reply: getRadioValue('compat_reply').slice(0, 60) || null,
                f_nav: getRadioValue('compat_nav').slice(0, 60) || null,
                f_zombie: getRadioValue('compat_zombie').slice(0, 60) || null,

                why_me: form.why_choose_you.value.trim().slice(0, 600),
                privacy_acknowledged: Boolean(form.privacy_acknowledged.checked)
            };
        }

        function computeArchetypeAndScores(data) {
            const zombie = data.f_zombie || '';
            const nav = data.f_nav || '';
            const love = data.love_language || '';

            let archetype = 'High-Chemistry Contender';
            if (zombie.includes('Tactical duo')) archetype = 'Co-Op Apocalypse Partner';
            else if (nav.includes('Elite co-pilot')) archetype = 'Certified Passenger Princess / Navigator';
            else if (love === 'Words of Affirmation') archetype = 'Certified Hopeless Romantic';
            else if (love === 'Acts of Service') archetype = 'Thoughtful Action Hero';
            else if (love === 'Quality Time') archetype = 'Golden Hour Conversationalist';

            const optionalCount = [
                data.contact,
                data.ideal_date,
                data.loyalty,
                data.boundaries,
                data.expectations,
                data.bad_day
            ].filter(Boolean).length;

            const effort = Math.min(100, 86 + optionalCount * 2 + (data.why_me.length > 80 ? 2 : 0));
            const snacks = (data.f_pizza || '').includes('Half-and-half') || (data.f_pizza || '').includes('Masterpiece') ? 98 : 91;
            const chemistry = Math.min(99, 91 + (state.flagGreens * 2));

            return {
                archetype,
                scores: { chemistry: `${chemistry}%`, snacks: `${snacks}%`, effort: `${effort}%` }
            };
        }

        function validateStep(stepIndex) {
            let firstInvalidEl = null;
            let valid = true;

            const markInvalid = (name, msg, focusTarget) => {
                setFieldError(name, msg);
                valid = false;
                if (!firstInvalidEl) firstInvalidEl = focusTarget || form.elements[name];
            };

            if (stepIndex === 0) {
                ['full_name', 'age', 'gender'].forEach(clearFieldError);
                if (!form.full_name.value.trim()) markInvalid('full_name', 'Tell us your name (even a bold alias works).');
                const ageVal = Number(form.age.value);
                if (!form.age.value || Number.isNaN(ageVal) || ageVal < 18 || ageVal > 99) {
                    markInvalid('age', 'Please enter a valid age between 18 and 99.');
                }
                if (!getRadioValue('gender')) {
                    markInvalid('gender', 'Please choose an option above.', form.querySelector('[data-radio-group="gender"]'));
                }
            }

            if (stepIndex === 1) {
                ['how_we_met', 'what_attracted_you', 'guessed_birthday', 'favorite_food', 'favorite_music', 'hobbies']
                    .forEach(clearFieldError);

                const how = getRadioValue('how_we_met');
                if (!how) {
                    markInvalid('how_we_met', 'Pick how our paths crossed.', form.querySelector('[data-radio-group="how_we_met"]'));
                } else if (how === 'Other' && !howDetailInput.value.trim()) {
                    markInvalid('how_we_met', 'Give us a quick hint about the plot twist!', howDetailInput);
                }

                if (form.what_attracted_you.value.trim().length < 2) {
                    markInvalid('what_attracted_you', 'Give at least a brief honest (or flattering) answer.');
                }
                if (!form.guessed_birthday.value.trim()) {
                    markInvalid('guessed_birthday', 'Take a wild guess at the birthday!');
                }
                if (!form.favorite_food.value.trim()) {
                    markInvalid('favorite_food', 'Tell me your favourite food.');
                }
                if (!form.favorite_music.value.trim()) {
                    markInvalid('favorite_music', 'Drop at least one artist, genre, or vibe.');
                }
                if (!form.hobbies.value.trim()) {
                    markInvalid('hobbies', 'Share at least one hobby or weekend habit.');
                }
            }

            if (stepIndex === 2) {
                ['biggest_ambition', 'love_language', 'argument_style'].forEach(clearFieldError);
                if (form.biggest_ambition.value.trim().length < 2) {
                    markInvalid('biggest_ambition', 'Share even a small or secret ambition you care about.');
                }
                if (!getRadioValue('love_language')) {
                    markInvalid('love_language', 'Select your primary love language.', form.querySelector('[data-radio-group="love_language"]'));
                }
                if (!getRadioValue('argument_style')) {
                    markInvalid('argument_style', 'Choose how you typically handle disagreements.', form.querySelector('[data-radio-group="argument_style"]'));
                }
            }

            if (stepIndex === 3) {
                ['dealbreakers', 'compat_pizza', 'compat_reply', 'compat_nav', 'compat_zombie'].forEach(clearFieldError);
                if (form.dealbreakers.value.trim().length < 2) {
                    markInvalid('dealbreakers', 'Share at least one hard no or dealbreaker.');
                }
                ['compat_pizza', 'compat_reply', 'compat_nav', 'compat_zombie'].forEach((group) => {
                    if (!getRadioValue(group)) {
                        markInvalid(group, 'Please pick an answer to this crucial test.', form.querySelector(`[data-radio-group="${group}"]`));
                    }
                });
            }

            if (stepIndex === 4) {
                ['why_choose_you', 'privacy_acknowledged'].forEach(clearFieldError);
                if (form.why_choose_you.value.trim().length < 5) {
                    markInvalid('why_choose_you', 'Give us at least one memorable sentence for your closing pitch!');
                }
                if (!form.privacy_acknowledged.checked) {
                    markInvalid('privacy_acknowledged', 'Please confirm the privacy & storage notice before submitting.');
                }
            }

            if (!valid && firstInvalidEl) {
                firstInvalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                if (typeof firstInvalidEl.focus === 'function') {
                    firstInvalidEl.focus({ preventScroll: true });
                }
            }
            return valid;
        }

        function goToStep(targetIndex, { skipScroll = false } = {}) {
            state.currentStep = Math.max(0, Math.min(steps.length - 1, targetIndex));

            steps.forEach((fs, idx) => {
                const active = idx === state.currentStep;
                fs.classList.toggle('active', active);
                fs.hidden = !active;
            });

            chapterPills.forEach((pill, idx) => {
                pill.classList.toggle('active', idx === state.currentStep);
                pill.classList.toggle('completed', idx < state.currentStep);
            });

            const pct = Math.round(((state.currentStep + 1) / steps.length) * 100);
            if (progressFill) progressFill.style.width = `${pct}%`;
            if (progressBar) progressBar.setAttribute('aria-valuenow', String(pct));
            if (progressPercent) progressPercent.textContent = `${pct}%`;
            if (progressLabel) progressLabel.textContent = CHAPTER_TITLES[state.currentStep];

            if (prevBtn) prevBtn.hidden = state.currentStep === 0;
            if (nextBtn) nextBtn.hidden = state.currentStep === steps.length - 1;
            if (submitBtn) submitBtn.hidden = state.currentStep !== steps.length - 1;

            hideFormAlert();
            if (!skipScroll) {
                $('#form-shell')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }

        function saveDraft() {
            const payload = {
                step: state.currentStep,
                how_we_met_detail: howDetailInput?.value || '',
                values: {
                    full_name: form.full_name.value,
                    age: form.age.value,
                    gender: getRadioValue('gender'),
                    contact_info: form.contact_info.value,
                    how_we_met: getRadioValue('how_we_met'),
                    what_attracted_you: form.what_attracted_you.value,
                    guessed_birthday: form.guessed_birthday.value,
                    favorite_food: form.favorite_food.value,
                    favorite_music: form.favorite_music.value,
                    hobbies: form.hobbies.value,
                    biggest_ambition: form.biggest_ambition.value,
                    love_language: getRadioValue('love_language'),
                    ideal_date: form.ideal_date.value,
                    argument_style: getRadioValue('argument_style'),
                    loyalty_meaning: form.loyalty_meaning.value,
                    boundaries: form.boundaries.value,
                    dealbreakers: form.dealbreakers.value,
                    partner_expectations: form.partner_expectations.value,
                    bad_day_support: form.bad_day_support.value,
                    compat_pizza: getRadioValue('compat_pizza'),
                    compat_reply: getRadioValue('compat_reply'),
                    compat_nav: getRadioValue('compat_nav'),
                    compat_zombie: getRadioValue('compat_zombie'),
                    why_choose_you: form.why_choose_you.value
                }
            };
            localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(payload));
            if (draftIndicator) draftIndicator.textContent = 'Draft saved locally';
        }

        function restoreDraft() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.draft);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                const vals = parsed.values || {};

                Object.entries(vals).forEach(([key, val]) => {
                    if (!val) return;
                    const radio = form.querySelector(`input[type="radio"][name="${key}"][value="${CSS.escape(String(val))}"]`);
                    if (radio) {
                        radio.checked = true;
                        return;
                    }
                    const el = form.elements[key];
                    if (el && el.type !== 'checkbox') el.value = val;
                });

                if (howDetailInput && getRadioValue('how_we_met') === 'Other') {
                    howDetailInput.hidden = false;
                    howDetailInput.value = parsed.how_we_met_detail || '';
                }

                updateWhyCounter();
                if (typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step < steps.length) {
                    goToStep(parsed.step, { skipScroll: true });
                }
            } catch {
                // Ignore invalid draft
            }
        }

        function updateWhyCounter() {
            if (!whyInput || !whyCounter) return;
            whyCounter.textContent = `${whyInput.value.length} / 600`;
        }

        function renderSuccessReceipt(receipt) {
            form.hidden = true;
            if (formProgressHeader) formProgressHeader.hidden = true;
            if (alreadyBanner) alreadyBanner.hidden = true;
            if (errorBanner) errorBanner.hidden = true;
            if (successPanel) successPanel.hidden = false;

            $('#receipt-name').textContent = receipt.full_name;
            $('#receipt-archetype').textContent = receipt.archetype;
            $('#receipt-ref').textContent = receipt.ref;
            $('#receipt-time').textContent = formatDisplayDate(receipt.submitted_at);

            const scores = receipt.scores || { chemistry: '96%', snacks: '92%', effort: '98%' };
            $('#score-chemistry').textContent = scores.chemistry;
            $('#score-snacks').textContent = scores.snacks;
            $('#score-effort').textContent = scores.effort;
        }

        function checkExistingReceipt() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.receipt);
                if (!raw) return;
                const receipt = JSON.parse(raw);
                if (!receipt || !receipt.ref) return;
                if (alreadyBanner) {
                    alreadyBanner.hidden = false;
                    $('#already-banner-details').textContent =
                        `Submitted as ${receipt.full_name} (${receipt.ref}) on ${formatDisplayDate(receipt.submitted_at)}.`;
                }
            } catch {
                // Ignore
            }
        }

        form.addEventListener('input', (e) => {
            if (e.target && e.target.name) clearFieldError(e.target.name);
            if (e.target === whyInput) updateWhyCounter();
            clearTimeout(saveDraftTimer);
            saveDraftTimer = setTimeout(saveDraft, 220);
        });

        form.addEventListener('change', (e) => {
            if (e.target && e.target.name) {
                clearFieldError(e.target.name);
                if (e.target.name === 'how_we_met' && howDetailInput) {
                    const isOther = e.target.value === 'Other';
                    howDetailInput.hidden = !isOther;
                    if (isOther) howDetailInput.focus();
                }
            }
            saveDraft();
        });

        nextBtn?.addEventListener('click', () => {
            if (validateStep(state.currentStep)) goToStep(state.currentStep + 1);
        });

        prevBtn?.addEventListener('click', () => goToStep(state.currentStep - 1));

        chapterPills.forEach((pill) => {
            pill.addEventListener('click', () => {
                const target = Number(pill.dataset.step);
                if (target <= state.currentStep) {
                    goToStep(target);
                    return;
                }
                for (let s = state.currentStep; s < target; s++) {
                    if (!validateStep(s)) {
                        goToStep(s);
                        return;
                    }
                }
                goToStep(target);
            });
        });

        $('#view-saved-receipt-btn')?.addEventListener('click', () => {
            try {
                const receipt = JSON.parse(localStorage.getItem(STORAGE_KEYS.receipt) || '{}');
                if (receipt.ref) renderSuccessReceipt(receipt);
            } catch {
                // Ignore
            }
        });

        const startFreshApplication = () => {
            form.reset();
            localStorage.removeItem(STORAGE_KEYS.draft);
            localStorage.removeItem(STORAGE_KEYS.receipt);
            resetSubmissionId();
            if (howDetailInput) howDetailInput.hidden = true;
            if (alreadyBanner) alreadyBanner.hidden = true;
            if (successPanel) successPanel.hidden = true;
            if (formProgressHeader) formProgressHeader.hidden = false;
            form.hidden = false;
            updateWhyCounter();
            goToStep(0);
        };

        $('#unlock-new-application-btn')?.addEventListener('click', startFreshApplication);
        $('#submit-another-btn')?.addEventListener('click', startFreshApplication);

        $('#copy-receipt-btn')?.addEventListener('click', async () => {
            const btn = $('#copy-receipt-btn');
            const summary = [
                'Applications Are Open \u2014 Official Confirmation',
                `Applicant: ${$('#receipt-name')?.textContent}`,
                `Archetype: ${$('#receipt-archetype')?.textContent}`,
                `Reference: ${$('#receipt-ref')?.textContent}`,
                `Timestamp: ${$('#receipt-time')?.textContent}`
            ].join('\n');

            try {
                await navigator.clipboard.writeText(summary);
                if (btn) btn.textContent = 'Copied!';
                setTimeout(() => {
                    if (btn) btn.textContent = 'Copy Summary';
                }, 2200);
            } catch {
                if (btn) btn.textContent = 'Screenshot This Card';
            }
        });

        // Generate downloadable editorial PNG keepsake card
        $('#download-keepsake-btn')?.addEventListener('click', () => {
            const name = $('#receipt-name')?.textContent || 'Applicant';
            const archetype = $('#receipt-archetype')?.textContent || 'Contender';
            const ref = $('#receipt-ref')?.textContent || 'APP-EDITION22';
            const time = $('#receipt-time')?.textContent || '';

            const c = document.createElement('canvas');
            c.width = 900;
            c.height = 1120;
            const g = c.getContext('2d');
            if (!g) return;

            const bg = g.createLinearGradient(0, 0, 900, 1120);
            bg.addColorStop(0, '#fffdf9');
            bg.addColorStop(0.55, '#fdf0ed');
            bg.addColorStop(1, '#f8e2df');
            g.fillStyle = bg;
            g.fillRect(0, 0, 900, 1120);

            g.strokeStyle = 'rgba(180, 83, 100, 0.35)';
            g.lineWidth = 2;
            g.strokeRect(42, 42, 816, 1036);
            g.strokeStyle = 'rgba(198, 154, 116, 0.3)';
            g.strokeRect(56, 56, 788, 1008);

            g.textAlign = 'center';
            g.fillStyle = '#b45364';
            g.font = '600 18px Inter, sans-serif';
            g.fillText('OFFICIAL ROMANCE DOSSIER \u2022 EDITION XXII', 450, 130);

            g.fillStyle = '#23181c';
            g.font = '400 62px Georgia, serif';
            g.fillText('Applications Are Open', 450, 225);

            g.fillStyle = '#8d3848';
            g.font = 'italic 34px Georgia, serif';
            g.fillText('Officially Under Consideration', 450, 280);

            // Wax seal heart emblem
            g.beginPath();
            g.arc(450, 400, 58, 0, Math.PI * 2);
            g.fillStyle = '#fae7ea';
            g.fill();
            g.strokeStyle = '#b45364';
            g.lineWidth = 2;
            g.stroke();

            g.fillStyle = '#b45364';
            g.font = '400 50px Georgia, serif';
            g.fillText('\u2665', 450, 417);

            const rows = [
                ['APPLICANT', name],
                ['ARCHETYPE', archetype],
                ['DOSSIER REF', ref],
                ['TIMESTAMP', time]
            ];

            let y = 550;
            rows.forEach(([lbl, val]) => {
                g.fillStyle = '#8c737b';
                g.font = '600 16px Inter, sans-serif';
                g.fillText(lbl, 450, y);

                g.fillStyle = '#23181c';
                g.font = '400 30px Georgia, serif';
                g.fillText(val.slice(0, 38), 450, y + 40);

                g.strokeStyle = 'rgba(35, 24, 28, 0.1)';
                g.lineWidth = 1;
                g.beginPath();
                g.moveTo(150, y + 66);
                g.lineTo(750, y + 66);
                g.stroke();
                y += 108;
            });

            g.fillStyle = '#8c737b';
            g.font = '400 18px Inter, sans-serif';
            g.fillText('Private submission sealed & timestamped', 450, 1005);

            const link = document.createElement('a');
            link.download = `dossier-${ref.toLowerCase()}.png`;
            link.href = c.toDataURL('image/png');
            link.click();
        });

        // Real Supabase Submit Handler
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (state.isSubmitting) return;
            hideFormAlert();

            for (let s = 0; s < steps.length; s++) {
                if (!validateStep(s)) {
                    goToStep(s);
                    return;
                }
            }

            if (!isSupabaseConfigured()) {
                showFormAlert(
                    'Database URL Not Configured Yet',
                    'Your publishable key is already wired in, but SUPABASE_CONFIG.url in script.js still has the placeholder URL. Paste your Project URL from Supabase Project Settings -> Data API, and try again.'
                );
                return;
            }

            const data = collectFormData();
            const submissionId = getOrCreateSubmissionId();
            const { archetype, scores } = computeArchetypeAndScores(data);

            // Payload matches public.applications SQL schema columns 1:1
            const recordPayload = {
                client_id: submissionId,
                name: data.name,
                age: data.age,
                gender: data.gender,
                contact: data.contact,
                how_known: data.how_known,
                attraction: data.attraction,
                birthday: data.birthday,
                fav_food: data.fav_food,
                fav_music: data.fav_music,
                hobbies: data.hobbies,
                ambition: data.ambition,
                love_language: data.love_language,
                ideal_date: data.ideal_date,
                arguments: data.arguments,
                loyalty: data.loyalty,
                boundaries: data.boundaries,
                dealbreakers: data.dealbreakers,
                expectations: data.expectations,
                bad_day: data.bad_day,
                f_pizza: data.f_pizza,
                f_reply: data.f_reply,
                f_nav: data.f_nav,
                f_zombie: data.f_zombie,
                why_me: data.why_me
            };

            state.isSubmitting = true;
            submitBtn.disabled = true;
            submitBtn.classList.add('is-loading');
            $('.submit-btn-label', submitBtn).textContent = 'Sealing Your Dossier...';

            try {
                const endpoint = `${getBaseUrl()}/rest/v1/${SUPABASE_CONFIG.tableName}`;
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        apikey: SUPABASE_CONFIG.publishableKey,
                        Prefer: 'return=minimal'
                    },
                    body: JSON.stringify(recordPayload)
                });

                let errorBody = null;
                if (!response.ok) {
                    errorBody = await response.json().catch(() => null);
                }

                const isDuplicateRetry =
                    response.status === 409 ||
                    (errorBody && errorBody.code === '23505');

                if (!response.ok && !isDuplicateRetry) {
                    const detail =
                        (errorBody && (errorBody.message || errorBody.error_description || errorBody.hint)) ||
                        `Server returned status ${response.status}.`;
                    throw new Error(detail);
                }

                const receipt = {
                    full_name: data.name,
                    archetype,
                    scores,
                    ref: `APP-${submissionId.slice(0, 8).toUpperCase()}`,
                    submitted_at: new Date().toISOString()
                };

                localStorage.setItem(STORAGE_KEYS.receipt, JSON.stringify(receipt));
                localStorage.removeItem(STORAGE_KEYS.draft);
                resetSubmissionId();

                // Gently reflect real submission in monotonic activity tracker
                if (typeof window.__bumpPortalActivity === 'function') {
                    window.__bumpPortalActivity('New application sealed moments ago');
                }

                renderSuccessReceipt(receipt);
                launchCelebrationBurst();
                successPanel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch (err) {
                showFormAlert(
                    'Could Not Save Your Application',
                    `${err.message || 'Network connection error.'} Your answers are safely preserved locally — please retry.`
                );
            } finally {
                state.isSubmitting = false;
                submitBtn.disabled = false;
                submitBtn.classList.remove('is-loading');
                $('.submit-btn-label', submitBtn).textContent = 'Seal & Submit Application';
            }
        });

        restoreDraft();
        checkExistingReceipt();
        updateWhyCounter();
    }

    /* ----------------------------------------------------------------------
       7. MONOTONIC HUMAN-PACED 24H APPLICATION ACTIVITY (NEVER REDUCES)
       Reaches 50 organically over 24 hours; strictly monotonic across refreshes.
       ---------------------------------------------------------------------- */
    function initLiveActivity() {
        const counterEl = $('#activity-counter-value');
        const heroCountEl = $('#hero-live-count');
        const cyclePercentEl = $('#activity-cycle-percent');
        const gaugeEl = $('#activity-gauge-fill');
        const feedList = $('#activity-feed-list');
        const muteBtn = $('#toggle-activity-toasts');
        const toastRegion = $('#activity-toast-region');
        const sparkLine = $('#velocity-line');
        const sparkArea = $('#velocity-area');
        const sparkDot = $('#velocity-dot');

        if (!counterEl || !gaugeEl || !feedList) return;

        const CIRCUMFERENCE = 414.7;
        const WINDOW_MS = 24 * 60 * 60 * 1000;
        const TARGET_MAX = 50;

        // Deterministic PRNG for organic human arrival intervals
        function mulberry32(seed) {
            let a = seed >>> 0;
            return function () {
                a |= 0;
                a = (a + 0x6d2b79f5) | 0;
                let t = Math.imul(a ^ (a >>> 15), 1 | a);
                t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            };
        }

        function getOrCreateSchedule() {
            let seed = Number(localStorage.getItem(STORAGE_KEYS.windowScheduleSeed));
            if (!seed || Number.isNaN(seed)) {
                seed = Math.floor(100000 + Math.random() * 900000);
                localStorage.setItem(STORAGE_KEYS.windowScheduleSeed, String(seed));
            }

            let startTs = Number(localStorage.getItem(STORAGE_KEYS.windowStart));
            const rand = mulberry32(seed);
            if (!startTs || Number.isNaN(startTs)) {
                // Start window naturally mid-cycle (between 3.5h and 9.5h ago) so pace feels alive
                const initialAgeMs = (3.5 + rand() * 6.0) * 3600000;
                startTs = Date.now() - initialAgeMs;
                localStorage.setItem(STORAGE_KEYS.windowStart, String(startTs));
            }

            // Generate 50 non-uniform human-paced arrival offsets within [0, 24h]
            const weights = Array.from({ length: TARGET_MAX }, (_, idx) => {
                const wave = 0.7 + 0.55 * Math.sin((idx / TARGET_MAX) * Math.PI); // natural daytime/evening surge
                return (0.35 + rand() * 1.45) * wave;
            });
            const totalWeight = weights.reduce((acc, w) => acc + w, 0);
            let cumulative = 0;
            const arrivalOffsetsMs = weights.map((w) => {
                cumulative += w;
                return Math.round((cumulative / totalWeight) * WINDOW_MS);
            });

            return { startTs, arrivalOffsetsMs };
        }

        const { startTs, arrivalOffsetsMs } = getOrCreateSchedule();

        function getMonotonicCount() {
            const elapsed = Math.max(0, Date.now() - startTs);
            let scheduledCount = 1;
            for (let i = 0; i < arrivalOffsetsMs.length; i++) {
                if (elapsed >= arrivalOffsetsMs[i]) {
                    scheduledCount = i + 1;
                } else {
                    break;
                }
            }
            scheduledCount = Math.min(TARGET_MAX, Math.max(1, scheduledCount));
            const storedPeak = Number(localStorage.getItem(STORAGE_KEYS.windowPeak) || '1');
            const monotonic = Math.min(TARGET_MAX, Math.max(storedPeak, scheduledCount));
            localStorage.setItem(STORAGE_KEYS.windowPeak, String(monotonic));
            return monotonic;
        }

        function renderSparkline(count) {
            if (!sparkLine || !sparkArea || !sparkDot) return;
            const points = [];
            const maxX = 290;
            const startX = 10;
            const steps = Math.max(2, count);

            for (let i = 0; i < steps; i++) {
                const x = startX + ((i / (TARGET_MAX - 1)) * (maxX - startX));
                const normalized = (i + 1) / TARGET_MAX;
                const y = 54 - normalized * 42;
                points.push([x, y]);
            }

            const lineD = points.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
            const last = points[points.length - 1];
            const areaD = `${lineD} L ${last[0].toFixed(1)} 58 L ${points[0][0].toFixed(1)} 58 Z`;

            sparkLine.setAttribute('d', lineD);
            sparkArea.setAttribute('d', areaD);
            sparkDot.setAttribute('cx', last[0].toFixed(1));
            sparkDot.setAttribute('cy', last[1].toFixed(1));
        }

        function renderCounter(count) {
            const pct = Math.round((count / TARGET_MAX) * 100);
            counterEl.textContent = String(count);
            if (heroCountEl) heroCountEl.textContent = String(count);
            if (cyclePercentEl) cyclePercentEl.textContent = `${pct}%`;
            gaugeEl.style.strokeDashoffset = String(CIRCUMFERENCE - (CIRCUMFERENCE * count) / TARGET_MAX);
            renderSparkline(count);
        }

        function pushFeedItem(text, timeLabel = 'Just now') {
            const li = document.createElement('li');
            li.className = 'activity-feed-item';
            li.innerHTML = `
                <div class="activity-feed-left">
                    <span class="activity-feed-dot" aria-hidden="true"></span>
                    <span>${escapeHtml(text)}</span>
                </div>
                <span class="activity-feed-time">${escapeHtml(timeLabel)}</span>
            `;
            feedList.prepend(li);
            while (feedList.children.length > 3) {
                feedList.lastElementChild.remove();
            }
        }

        function showActivityToast(message) {
            if (state.alertsMuted || !toastRegion) return;
            const toast = document.createElement('div');
            toast.className = 'activity-toast';
            toast.innerHTML = `
                <span class="toast-tag">Live</span>
                <span>${escapeHtml(message)}</span>
            `;
            toastRegion.appendChild(toast);
            while (toastRegion.children.length > 2) {
                toastRegion.firstElementChild.remove();
            }
            setTimeout(() => {
                toast.classList.add('leaving');
                setTimeout(() => toast.remove(), 320);
            }, 4200);
        }

        function syncMuteButton() {
            if (!muteBtn) return;
            muteBtn.setAttribute('aria-pressed', String(state.alertsMuted));
            muteBtn.textContent = state.alertsMuted ? 'Resume Alerts' : 'Mute Alerts';
        }

        muteBtn?.addEventListener('click', () => {
            state.alertsMuted = !state.alertsMuted;
            localStorage.setItem(STORAGE_KEYS.alertsMuted, String(state.alertsMuted));
            syncMuteButton();
        });

        window.__bumpPortalActivity = (label = 'New application sealed') => {
            const current = getMonotonicCount();
            const next = Math.min(TARGET_MAX, current + 1);
            localStorage.setItem(STORAGE_KEYS.windowPeak, String(next));
            renderCounter(next);
            pushFeedItem(label, 'Just now');
            showActivityToast(label);
        };

        function scheduleNextOrganicPulse() {
            // Human randomized slow intervals (28s to 64s)
            const delayMs = 28000 + Math.floor(Math.random() * 36000);
            state.activityTimer = setTimeout(() => {
                if (!document.hidden) {
                    const current = getMonotonicCount();
                    if (current < TARGET_MAX && Math.random() < 0.65) {
                        const next = Math.min(TARGET_MAX, current + 1);
                        localStorage.setItem(STORAGE_KEYS.windowPeak, String(next));
                        renderCounter(next);
                        const msg = ACTIVITY_MESSAGES[Math.floor(Math.random() * ACTIVITY_MESSAGES.length)];
                        pushFeedItem(msg, 'Just now');
                        showActivityToast(msg);
                    } else {
                        renderCounter(current);
                    }
                }
                scheduleNextOrganicPulse();
            }, delayMs);
        }

        syncMuteButton();
        const initialCount = getMonotonicCount();
        renderCounter(initialCount);
        pushFeedItem('24-hour application window open', 'Active');
        pushFeedItem('Someone just filed an application', '3m ago');
        scheduleNextOrganicPulse();
    }

    /* ----------------------------------------------------------------------
       8. PRIVATE OWNER REVIEWER VAULT (#admin) — SUPABASE AUTH + RLS
       ---------------------------------------------------------------------- */
    function initAdminVault() {
        const modal = $('#admin-modal');
        if (!modal) return;

        const authView = $('#vault-auth-view');
        const inboxView = $('#vault-inbox-view');
        const loginForm = $('#vault-login-form');
        const authErrBox = $('#vault-auth-error');
        const authErrMsg = $('#vault-auth-error-msg');
        const signOutBtn = $('#vault-signout-btn');
        const listEl = $('#vault-applications-list');
        const listStatusEl = $('#vault-list-status');
        const searchInput = $('#vault-search');
        const connPill = $('#vault-conn-pill');

        function updateConnectionBadge() {
            if (!connPill) return;
            if (isSupabaseConfigured()) {
                connPill.textContent = `Connected: ${getBaseUrl()}`;
            } else {
                connPill.textContent = 'Pending SUPABASE_CONFIG.url in script.js';
            }
        }

        function setModalOpen(open) {
            modal.hidden = !open;
            if (open) {
                if (window.location.hash !== '#admin') {
                    history.replaceState(null, '', '#admin');
                }
                updateConnectionBadge();
                restoreAdminSession();
            } else if (window.location.hash === '#admin') {
                history.replaceState(null, '', window.location.pathname + window.location.search);
            }
        }

        function showAuthError(msg) {
            if (!authErrBox || !authErrMsg) return;
            authErrMsg.textContent = msg;
            authErrBox.hidden = false;
        }

        function clearAuthError() {
            if (authErrBox) authErrBox.hidden = true;
        }

        function restoreAdminSession() {
            try {
                const raw = sessionStorage.getItem(STORAGE_KEYS.adminSession);
                if (raw) {
                    const sess = JSON.parse(raw);
                    if (sess && sess.access_token) {
                        state.adminSession = sess;
                        showInboxView();
                        fetchRealApplications();
                        return;
                    }
                }
            } catch {
                // Ignore invalid session
            }
            showAuthView();
        }

        function showAuthView() {
            if (authView) authView.hidden = false;
            if (inboxView) inboxView.hidden = true;
            if (signOutBtn) signOutBtn.hidden = true;
        }

        function showInboxView() {
            if (authView) authView.hidden = true;
            if (inboxView) inboxView.hidden = false;
            if (signOutBtn) signOutBtn.hidden = false;
        }

        async function adminFetch(path, options = {}) {
            if (!isSupabaseConfigured()) {
                throw new Error('SUPABASE_CONFIG.url is not configured yet in script.js.');
            }
            const token = state.adminSession?.access_token;
            if (!token) throw new Error('Session expired. Please sign in again.');

            const res = await fetch(`${getBaseUrl()}${path}`, {
                ...options,
                headers: {
                    apikey: SUPABASE_CONFIG.publishableKey,
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    ...(options.headers || {})
                }
            });

            if (res.status === 401) {
                signOutAdmin();
                throw new Error('Session expired. Please sign in again.');
            }
            return res;
        }

        function signOutAdmin() {
            state.adminSession = null;
            state.adminRows = [];
            sessionStorage.removeItem(STORAGE_KEYS.adminSession);
            showAuthView();
        }

        async function fetchRealApplications() {
            if (!listStatusEl) return;
            listStatusEl.textContent = 'Loading real submissions from Supabase...';
            try {
                const res = await adminFetch(`/rest/v1/${SUPABASE_CONFIG.tableName}?select=*&order=created_at.desc`);
                if (!res.ok) {
                    const errJson = await res.json().catch(() => ({}));
                    throw new Error(errJson.message || `Failed to load applications (${res.status}).`);
                }
                const rows = await res.json();
                state.adminRows = Array.isArray(rows) ? rows : [];
                renderAdminStats();
                renderApplicationsList();
            } catch (err) {
                listStatusEl.textContent = err.message;
            }
        }

        function renderAdminStats() {
            const rows = state.adminRows;
            $('#vstat-total').textContent = String(rows.length);
            $('#vstat-contacts').textContent = String(rows.filter((r) => Boolean(r.contact)).length);
            const ages = rows.map((r) => Number(r.age)).filter((n) => !Number.isNaN(n) && n > 0);
            $('#vstat-avgage').textContent = ages.length
                ? (ages.reduce((a, b) => a + b, 0) / ages.length).toFixed(1)
                : '\u2014';
        }

        function getFilteredRows() {
            const q = (searchInput?.value || '').trim().toLowerCase();
            return state.adminRows.filter((row) => {
                if (!q) return true;
                return JSON.stringify(row).toLowerCase().includes(q);
            });
        }

        function formatCompatSummary(row) {
            return [
                `Pizza: ${row.f_pizza || '\u2014'}`,
                `Reply: ${row.f_reply || '\u2014'}`,
                `Nav: ${row.f_nav || '\u2014'}`,
                `Zombie: ${row.f_zombie || '\u2014'}`
            ].join(' | ');
        }

        function renderApplicationsList() {
            if (!listEl || !listStatusEl) return;
            const filtered = getFilteredRows();
            listStatusEl.textContent = `Showing ${filtered.length} of ${state.adminRows.length} real stored submission(s).`;

            if (!filtered.length) {
                listEl.innerHTML =
                    '<div class="app-card"><p>No visible rows yet. If you have already submitted rows and see them in Supabase Table Editor, run the <code>create policy "owner can read"</code> snippet in README_SETUP.md to enable viewing here inside #admin.</p></div>';
                return;
            }

            listEl.innerHTML = filtered
                .map((row) => {
                    const safeId = escapeHtml(row.id);
                    const fields = [
                        ['Contact', row.contact || 'Not provided'],
                        ['How We Met', row.how_known],
                        ['What Attracted You', row.attraction],
                        ['Birthday Guess', row.birthday],
                        ['Favourite Food', row.fav_food],
                        ['Favourite Music', row.fav_music],
                        ['Hobbies', row.hobbies],
                        ['Biggest Ambition', row.ambition],
                        ['Love Language', row.love_language],
                        ['Ideal Date', row.ideal_date || 'Skipped (optional)'],
                        ['Argument Style', row.arguments],
                        ['Loyalty Meaning', row.loyalty || 'Skipped (optional)'],
                        ['Boundaries', row.boundaries || 'Skipped (optional)'],
                        ['Dealbreakers', row.dealbreakers],
                        ['Partner Expectations', row.expectations || 'Skipped (optional)'],
                        ['Bad Day Support', row.bad_day || 'Skipped (optional)'],
                        ['Compatibility Rapid-Fire', formatCompatSummary(row)]
                    ];

                    return `
                        <article class="app-card" data-app-id="${safeId}">
                            <div class="app-card-top">
                                <div>
                                    <h3>${escapeHtml(row.name)}, ${escapeHtml(row.age)}</h3>
                                    <p class="app-meta">
                                        ${escapeHtml(row.gender || 'Unspecified')} &bull;
                                        ${escapeHtml(formatDisplayDate(row.created_at))}
                                    </p>
                                </div>
                            </div>

                            <div class="app-pitch-preview">
                                <strong>Why choose me:</strong> ${escapeHtml(row.why_me)}
                            </div>

                            <details>
                                <summary style="cursor:pointer; font-size:0.78rem; letter-spacing:1px; text-transform:uppercase; color:var(--accent-rose-deep);">
                                    Inspect All Answers
                                </summary>
                                <div class="app-details-grid">
                                    ${fields
                                        .map(
                                            ([label, val]) => `
                                            <div class="app-detail-item">
                                                <strong>${escapeHtml(label)}</strong>
                                                <p>${escapeHtml(val)}</p>
                                            </div>
                                        `
                                        )
                                        .join('')}
                                </div>
                                <div class="app-card-controls">
                                    <button type="button" class="btn btn-outline btn-sm row-delete-btn" data-id="${safeId}">Delete</button>
                                </div>
                            </details>
                        </article>
                    `;
                })
                .join('');
        }

        loginForm?.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearAuthError();

            if (!isSupabaseConfigured()) {
                showAuthError('Paste your Supabase Project URL into SUPABASE_CONFIG.url in script.js first.');
                return;
            }

            const email = $('#admin-email').value.trim();
            const password = $('#admin-password').value;
            const btn = $('#vault-login-submit');
            btn.disabled = true;

            try {
                const res = await fetch(`${getBaseUrl()}/auth/v1/token?grant_type=password`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        apikey: SUPABASE_CONFIG.publishableKey
                    },
                    body: JSON.stringify({ email, password })
                });
                const payload = await res.json();
                if (!res.ok || !payload.access_token) {
                    throw new Error(payload.error_description || payload.msg || 'Invalid email or password.');
                }
                state.adminSession = payload;
                sessionStorage.setItem(STORAGE_KEYS.adminSession, JSON.stringify(payload));
                loginForm.reset();
                showInboxView();
                fetchRealApplications();
            } catch (err) {
                showAuthError(err.message || 'Could not authenticate.');
            } finally {
                btn.disabled = false;
            }
        });

        listEl?.addEventListener('click', async (e) => {
            const delBtn = e.target.closest('.row-delete-btn');
            if (delBtn) {
                const id = delBtn.dataset.id;
                if (!window.confirm('Permanently delete this application from Supabase?')) return;
                try {
                    const res = await adminFetch(`/rest/v1/${SUPABASE_CONFIG.tableName}?id=eq.${encodeURIComponent(id)}`, {
                        method: 'DELETE'
                    });
                    if (!res.ok) throw new Error('Delete failed (ensure a DELETE RLS policy exists for authenticated).');
                    state.adminRows = state.adminRows.filter((r) => r.id !== id);
                    renderAdminStats();
                    renderApplicationsList();
                } catch (err) {
                    listStatusEl.textContent = err.message;
                }
            }
        });

        function downloadExport(filename, mime, content) {
            const blob = new Blob([content], { type: mime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        }

        $('#vault-export-json')?.addEventListener('click', () => {
            downloadExport(
                `applications-${new Date().toISOString().slice(0, 10)}.json`,
                'application/json',
                JSON.stringify(getFilteredRows(), null, 2)
            );
        });

        $('#vault-export-csv')?.addEventListener('click', () => {
            const rows = getFilteredRows();
            if (!rows.length) return;
            const headers = Object.keys(rows[0]);
            const escapeCsv = (v) => {
                const str = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
                return `"${str.replace(/"/g, '""')}"`;
            };
            const csv = [
                headers.join(','),
                ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(','))
            ].join('\n');
            downloadExport(`applications-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8', csv);
        });

        searchInput?.addEventListener('input', renderApplicationsList);
        $('#vault-refresh-btn')?.addEventListener('click', fetchRealApplications);
        signOutBtn?.addEventListener('click', signOutAdmin);

        $('#open-vault-top')?.addEventListener('click', () => setModalOpen(true));
        $('#open-vault-footer')?.addEventListener('click', () => setModalOpen(true));
        $('#vault-close-btn')?.addEventListener('click', () => setModalOpen(false));
        $('#vault-backdrop')?.addEventListener('click', () => setModalOpen(false));

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !modal.hidden) setModalOpen(false);
        });

        if (window.location.hash === '#admin') setModalOpen(true);
        window.addEventListener('hashchange', () => {
            if (window.location.hash === '#admin') setModalOpen(true);
        });
    }

    /* ----------------------------------------------------------------------
       9. BOOTSTRAP
       ---------------------------------------------------------------------- */
    document.addEventListener('DOMContentLoaded', () => {
        initPreloader();
        initMicroInteractions();
        initAmbientCanvas();
        initNavigationAndBriefing();
        initApplicationForm();
        initLiveActivity();
        initAdminVault();
    });
})();
