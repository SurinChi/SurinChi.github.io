// ====== 子页面手机端：在导航圆点之间滑动切换；最上层上滑返回主页 ======
// 圆点顺序即 DOM 顺序，第一个通常是「回到首页」。
// 上滑 = 往靠近「回到首页」的方向走；目标落在「回到首页」时 → 提示并确认返回主页。
// 其余目标 → 直接激活对应圆点（切换语录分类 / 跳转等）。
(function () {
    'use strict';

    // 首页有独立的切页逻辑，跳过
    if (document.querySelector('.page-container--dots')) return;

    function isMobile() {
        return window.matchMedia('(max-width: 600px)').matches;
    }

    // ---------- 圆点（导航按钮） ----------
    const navButtons = Array.prototype.slice.call(document.querySelectorAll('.nav button'));
    const homeIndex = navButtons.findIndex(function (b) {
        return /回到首页/.test(b.textContent);
    });

    function currentIndex() {
        const i = navButtons.findIndex(function (b) {
            return b.classList.contains('active');
        });
        if (i >= 0) return i;
        return homeIndex >= 0 ? homeIndex : 0;
    }

    // ---------- 侧边提示 ----------
    let hint = document.getElementById('pageHint');
    if (!hint) {
        hint = document.createElement('div');
        hint.id = 'pageHint';
        hint.className = 'page-hint';
        hint.setAttribute('aria-hidden', 'true');
        hint.innerHTML =
            '<span class="page-hint-arrow">▲</span>' +
            '<span class="page-hint-label"></span>';
        document.body.appendChild(hint);
    }
    const hintArrow = hint.querySelector('.page-hint-arrow');
    const hintLabel = hint.querySelector('.page-hint-label');

    // ---------- 返回主页确认弹窗 ----------
    const confirmEl = document.createElement('div');
    confirmEl.className = 'leave-confirm';
    confirmEl.innerHTML =
        '<div class="leave-confirm-box">' +
        '<h3>返回主页？</h3>' +
        '<p>你将离开当前页面，未提交的内容会丢失。</p>' +
        '<div class="leave-confirm-actions">' +
        '<button type="button" class="leave-cancel">先不</button>' +
        '<button type="button" class="leave-ok">返回主页</button>' +
        '</div>' +
        '</div>';
    document.body.appendChild(confirmEl);

    function closeConfirm() {
        confirmEl.classList.remove('show');
    }

    confirmEl.querySelector('.leave-cancel').addEventListener('click', closeConfirm);
    confirmEl.querySelector('.leave-ok').addEventListener('click', leaveWithAnimation);
    confirmEl.addEventListener('click', function (e) {
        if (e.target === confirmEl) closeConfirm();
    });

    // ---------- 滑动识别 ----------
    let startY = 0;
    let startX = 0;
    let canStart = false;
    let scrollEl = null;
    let lastDir = 1; // 最近一次翻页方向：1 下一页，-1 上一页

    function findScrollable(el) {
        while (el && el !== document.body && el !== document.documentElement) {
            if (el.scrollHeight - el.clientHeight > 2) {
                const oy = window.getComputedStyle(el).overflowY;
                if (oy === 'auto' || oy === 'scroll') return el;
            }
            el = el.parentElement;
        }
        return null;
    }

    // 内容在滑动方向上是否已到边界
    function atBoundary(el, dy) {
        if (!el) return true;
        if (dy < 0) return el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
        return el.scrollTop <= 2;
    }

    function hideHint() {
        hint.classList.remove('show');
    }

    // dir: -1 上滑（靠近「回到首页」），+1 下滑
    function resolveTarget(dir) {
        const i = currentIndex();
        const t = i + dir;
        if (t < 0 || t === homeIndex) return -1;      // 目标落在「回到首页」
        if (t >= navButtons.length) return undefined; // 没有更多圆点
        return t;
    }

    document.addEventListener('touchstart', function (e) {
        canStart = false;
        scrollEl = null;
        if (!isMobile()) return;

        const t = e.touches[0];
        startY = t.clientY;
        startX = t.clientX;

        const target = e.target;
        const closest = target && target.closest ? target.closest.bind(target) : null;
        if (closest && closest('.nav')) return; // 点在圆点导航上

        canStart = true;
        scrollEl = findScrollable(target);
    }, { passive: true });

    document.addEventListener('touchmove', function (e) {
        if (!isMobile() || !canStart) return;

        const t = e.touches[0];
        const dy = t.clientY - startY;
        const dx = t.clientX - startX;

        if (Math.abs(dy) < 24 || Math.abs(dy) < Math.abs(dx)) {
            hideHint();
            return;
        }

        if (!atBoundary(scrollEl, dy)) {
            hideHint();
            return;
        }

        // 物理方向：手指上滑 = 往列表下方 = 下一页；手指下滑 = 往列表上方 = 上一页
        const dir = dy < 0 ? 1 : -1;
        const target = resolveTarget(dir);

        if (target === undefined) {
            hideHint();
            return;
        }

        // 箭头指向目标圆点所在方向：往「回到首页」走（上方）→ ▲，往下一个点（下方）→ ▼
        hintArrow.textContent = dir < 0 ? '▲' : '▼';
        hintLabel.textContent = target === -1
            ? '返回主页'
            : navButtons[target].textContent.trim();
        hint.classList.add('show');
    }, { passive: true });

    document.addEventListener('touchend', function (e) {
        if (!isMobile()) return;
        hideHint();
        if (!canStart) return;

        const t = e.changedTouches[0];
        const dy = t.clientY - startY;
        const dx = t.clientX - startX;

        if (Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx)) return;
        if (!atBoundary(scrollEl, dy)) return;

        // 物理方向：手指上滑 = 下一页；手指下滑 = 上一页
        const dir = dy < 0 ? 1 : -1;
        const target = resolveTarget(dir);
        if (target === undefined) return;

        lastDir = dir;

        if (target === -1) {
            confirmEl.classList.add('show');
        } else {
            navButtons[target].click(); // 激活相邻圆点
        }
    }, { passive: true });

    // ---------- 确认后：先滑出，再跳转 ----------
    function leaveWithAnimation() {
        closeConfirm();
        // 沿滑动方向滑出：上一页（手指下滑）→ 向下滑出；下一页 → 向上滑出
        document.body.classList.add(lastDir < 0 ? 'leaving-down' : 'leaving-up');
        window.setTimeout(function () {
            window.location.href = 'index.html';
        }, 280);
    }
})();
