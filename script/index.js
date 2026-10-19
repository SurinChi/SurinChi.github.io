// ====== 页面顺序与切换 ======
const PAGES = ['page-home', 'page-tools', 'page-about', 'page-projects', 'page-contact'];
const PAGE_LABELS = {
    'page-home': '首页',
    'page-tools': '工具',
    'page-about': '关于',
    'page-projects': '作品',
    'page-contact': '联系'
};
const buttons = document.querySelectorAll('.nav button');

let currentPage = 'page-home';

function activatePage(id, dir) {
    if (!PAGES.includes(id)) return;
    PAGES.forEach(function (pid) {
        const el = document.getElementById(pid);
        if (el) el.classList.remove('active', 'slide-next', 'slide-prev');
    });
    const target = document.getElementById(id);
    if (target) {
        target.classList.add('active');
        if (dir === 1) target.classList.add('slide-next');
        else if (dir === -1) target.classList.add('slide-prev');
    }
    buttons.forEach(function (b) {
        b.classList.toggle('active', b.dataset.page === id);
    });
    currentPage = id;
}

buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
        const id = this.dataset.page;
        const from = PAGES.indexOf(currentPage);
        const to = PAGES.indexOf(id);
        activatePage(id, to === from ? 0 : (to > from ? 1 : -1));
    });
});

// ====== 加载 Markdown ======
async function loadAboutMD() {
    const container = document.getElementById('about-content');
    try {
        const response = await fetch("Assets/docs/self-intro.md");
        if (!response.ok) throw new Error('文件加载失败');
        const markdown = await response.text();
        container.innerHTML = marked.parse(markdown);
    } catch (error) {
        container.innerHTML =
            `<div style="text-align:center;padding:30px 0;color:rgba(255,255,255,0.6);">
                ❌ 加载失败<br><span style="font-size:12px;opacity:0.5;">${error.message}</span>
            </div>`;
        console.error('加载 about.md 失败:', error);
    }
}

document.addEventListener('DOMContentLoaded', loadAboutMD);

// ====== 卡片横向滚动：桌面端把纵向滚轮映射为横向 ======
document.querySelectorAll('.project-grid').forEach(function (grid) {
    grid.addEventListener('wheel', function (e) {
        // 没有溢出、或本身就是横向手势时不接管
        if (grid.scrollWidth <= grid.clientWidth) return;
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

        const atStart = grid.scrollLeft <= 0 && e.deltaY < 0;
        const atEnd = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1 && e.deltaY > 0;
        if (atStart || atEnd) return; // 滚到头了，交还给页面

        e.preventDefault();
        grid.scrollLeft += e.deltaY;
    }, { passive: false });
});

// ====== 手机端：在内容滚动区之外上下滑动切换页面 ======
const pageHint = document.getElementById('pageHint');
const pageHintArrow = document.getElementById('pageHintArrow');
const pageHintLabel = document.getElementById('pageHintLabel');

function isMobileView() {
    return window.matchMedia('(max-width: 600px)').matches;
}

// 向上找最近一个「当前确实能纵向滚动」的祖先；找到说明这次触摸落在滚动内容里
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

let touchStartY = 0;
let touchStartX = 0;
let swipeAllowed = false;

function stepPage(delta) {
    const i = PAGES.indexOf(currentPage);
    const j = Math.min(Math.max(i + delta, 0), PAGES.length - 1);
    if (j !== i) activatePage(PAGES[j], delta);
}

function previewPage(delta) {
    const i = PAGES.indexOf(currentPage);
    const j = Math.min(Math.max(i + delta, 0), PAGES.length - 1);
    return j === i ? null : PAGES[j];
}

function showPageHint(id, delta) {
    if (!pageHint || !pageHintArrow || !pageHintLabel) return;
    // 箭头指向目标页在列表中的位置：上一页在上方 → ▲，下一页在下方 → ▼
    // （因此手指下滑=上一页=▲，手指上滑=下一页=▼，与手指方向相反、与翻页方向一致）
    pageHintArrow.textContent = delta > 0 ? '▼' : '▲';
    pageHintLabel.textContent = PAGE_LABELS[id] || '';
    pageHint.classList.add('show');
}

function hidePageHint() {
    if (pageHint) pageHint.classList.remove('show');
}

document.addEventListener('touchstart', function (e) {
    swipeAllowed = false;
    if (!isMobileView()) return;

    const t = e.touches[0];
    touchStartY = t.clientY;
    touchStartX = t.clientX;

    const target = e.target;
    const closest = target && target.closest ? target.closest.bind(target) : null;
    const onNav = !!(closest && closest('.nav'));

    // 落点：可滚动内容里 = 滚动页面；空白处 = 允许上下滑切换
    swipeAllowed = !onNav && !findScrollable(target);
}, { passive: true });

document.addEventListener('touchmove', function (e) {
    if (!isMobileView() || !swipeAllowed) return;

    const t = e.touches[0];
    const dy = t.clientY - touchStartY;
    const dx = t.clientX - touchStartX;

    // 不够竖直就先不提示
    if (Math.abs(dy) < 24 || Math.abs(dy) < Math.abs(dx)) {
        hidePageHint();
        return;
    }

    const nextId = previewPage(dy < 0 ? 1 : -1);
    if (nextId) {
        showPageHint(nextId, dy < 0 ? 1 : -1);
    } else {
        hidePageHint(); // 已经在第一页或最后一页
    }
}, { passive: true });

document.addEventListener('touchend', function (e) {
    if (!isMobileView()) return;
    hidePageHint();
    if (!swipeAllowed) return;

    const t = e.changedTouches[0];
    const dy = t.clientY - touchStartY;
    const dx = t.clientX - touchStartX;

    // 上滑切到下一页，下滑回到上一页
    if (Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx)) return;
    stepPage(dy < 0 ? 1 : -1);
}, { passive: true });