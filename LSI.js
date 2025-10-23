class LazyImage extends HTMLElement {
  constructor() {
    super();
    this.imgElement = null; // 内部的 <img> 元素
    this.observer = null;   // Intersection Observer 实例
    this.isLoaded = false;  // 标记是否已加载

    // 绑定方法，确保 this 指向当前实例
    this.loadContent = this.loadContent.bind(this);
  }

  // 元素首次连接到文档 DOM 时调用
  connectedCallback() {
    // 1. 设置初始结构和占位图
    this.setupPlaceholder();

    // 2. 检查浏览器是否支持 Intersection Observer
    if ('IntersectionObserver' in window) {
      this.initObserver();
    } else {
      // 3. 不支持时直接加载 (Fallback)
      this.loadContent();
    }
  }

  // 元素从文档 DOM 断开连接时调用
  disconnectedCallback() {
    if (this.observer) {
      this.observer.unobserve(this);
      this.observer = null;
    }
  }
    
  /**
   * 初始化内部结构和占位图
   */
  setupPlaceholder() {
    // 创建内部 <img> 元素
    this.imgElement = document.createElement('img');
    
    // 获取加载中图片源
    const loadingSrc = this.getAttribute('loading-src');
    if (loadingSrc) {
        this.imgElement.src = loadingSrc;
    } else {
        // 使用一个最小的透明占位符，防止浏览器尝试加载空 src
        this.imgElement.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    }

    // 设置初始加载状态
    this.setAttribute('data-loaded', 'false');

    // 清空元素内容并添加 <img>
    this.innerHTML = '';
    this.appendChild(this.imgElement);
  }


  /**
   * 初始化 Intersection Observer
   */
  initObserver() {
    const options = {
      root: null, // 视口 (Viewport) 为根元素
      rootMargin: '0px', // 元素进入视口即触发
      threshold: 0.01 // 元素 1% 可见时触发
    };

    this.observer = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        // 如果元素进入可视范围
        if (entry.isIntersecting) {
          // 停止观察
          observer.unobserve(entry.target);
          // 触发加载事件并开始加载
          this.loadContent();
        }
      });
    }, options);

    this.observer.observe(this);
  }

  /**
   * 触发加载事件并开始加载图片内容
   */
  loadContent() {
    if (this.isLoaded) return;
    this.isLoaded = true;

    const dataId = this.dataset.id || '';
    
    // 传入 data-id，用户可以在外部监听此事件并自定义逻辑
    this.dispatchEvent(new CustomEvent('load-start', { 
      detail: { id: dataId }, 
      bubbles: true 
    }));
    
    const srcUrl = this.dataset.src;
    const base64Data = this.dataset.base64;
    
    let finalSrc = srcUrl;
    if (base64Data) {
        // 如果是 base64，确保格式正确
        finalSrc = base64Data.startsWith('data:') ? base64Data : `data:image/png;base64,${base64Data}`;
    }
    
    if (!finalSrc) {
        console.warn('LazyImage: No image source (data-src or data-base64) provided for ID:', dataId);
        this.setAttribute('data-loaded', 'error');
        return;
    }

    // 使用一个新的 Image 对象来处理加载状态，防止直接设置 src 导致 loading-src 闪烁
    const tempImg = new Image();
    
    // 加载成功
    tempImg.onload = () => {
      this.imgElement.src = finalSrc; // 替换占位图
      this.setAttribute('data-loaded', 'true'); // 更新加载状态
      
      // 触发加载成功事件
      this.dispatchEvent(new CustomEvent('load-success', { 
        detail: { id: dataId, src: finalSrc },
        bubbles: true 
      }));
    };
    
    // 加载失败
    tempImg.onerror = (e) => {
      console.error('LazyImage: Failed to load image for ID:', dataId, 'Source:', finalSrc, e);
      this.setAttribute('data-loaded', 'error');
      
      // 触发加载失败事件
      this.dispatchEvent(new CustomEvent('load-error', { 
        detail: { id: dataId, src: finalSrc },
        bubbles: true 
      }));
    };
    
    // 开始加载
    tempImg.src = finalSrc;
  }
}

// 注册自定义元素
if (!customElements.get('lazy-image')) {
  customElements.define('lazy-image', LazyImage);
}