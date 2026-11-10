/**
 * @Dialog.js
 * @author  zhangxinxu
 * @version
 * @created 15-06-18
 * @edited  19-11-01
 * @edited  20-06-26 @ziven27
 * @edited  20-12-01 by zhangxinxu method extends from <dialog>
 * @edited  24-04-15 by zhangxinxu support modal dialog
 * @edited  26-11-04 by zhangxinxu remove polyfill and use AI to improve
 */

const Dialog = (() => {

    // 类名前缀
    const DIALOG = 'dialog';

    // 处理类名
    const CL = {
        add: (...arg) => `ui-${DIALOG}-${arg.join('-')}`,
        toString: (value) => `ui-${value || DIALOG}`
    };

    // 空回调，用于判断用户是否真的设置了回调
    const NOOP = function () {};

    // 是否处于模态状态，不支持:modal选择器的浏览器按false处理
    const funIsModal = function (ele) {
        try {
            return ele.matches(':modal');
        } catch (e) {
            return false;
        }
    };

    /**
   * 弹框实例方法
   * @param {Object} options 纯对象，可选参数
   */
    class Component {
        constructor (options = {}) {
            // 最终参数
            const objParams = {
                title: '',
                // 不同类别的内容类型
                content: '',
                // 弹框的宽度
                width: 'auto',
                // 弹框高度
                height: 'auto',
                // 不同类别的默认按钮
                buttons: [],
                // 关闭按钮
                closable: true,
                // 弹框显示、隐藏、移除的回调
                onShow: NOOP,
                onHide: NOOP,
                onRemove: NOOP,
                ...options
            };

            // 各个元素创建
            // 容器-含半透明遮罩背景
            const dialog = document.createElement(DIALOG);
            dialog.setAttribute('is', 'ui-dialog');

            // MutationObserver是一个异步的过程，因此
            // 元素样式的设置在'DOMContentLoaded'事件之后完成
            dialog.addEventListener('DOMContentLoaded', () => {
                // 务必有传参
                // 否则不会对初始元素进行处理
                if (Object.keys(options).length) {
                    // 改变参数，会自动触发DOM元素内容的变化
                    dialog.setParams({
                        ...objParams
                    });
                }

                // 显示
                if (dialog.hasAttribute('modal')) {
                    dialog.showModal();
                } else {
                    dialog.show();
                }
            });

            // 插入的细节
            // 1. 插在所有dialog的前面
            // 2. 如果没有，则放在页面后面
            const eleExistDialog = document.querySelector('body > ' +  DIALOG);

            if (eleExistDialog) {
                eleExistDialog.insertAdjacentElement('beforebegin', dialog);
            } else {
                document.body.appendChild(dialog);
            }

            // 注册当前<dialog>元素
            // 为了可以立即使用alert()、confirm()方法，
            // 在这里提前注册了
            funDialogRegist(dialog);

            return dialog;
        }
    }

    // 弹框元素的方法表
    // 所有实例共享同一份实现，避免每次注册都重复创建
    let objDialogMethods = null;
    const funGetDialogMethods = function (funCreate) {
        if (!objDialogMethods) {
            objDialogMethods = funCreate();
        }

        return objDialogMethods;
    };

    /**
     * alert 和 confirm 弹框的公共处理
     * @param  {Object} dialog      <dialog>元素
     * @param  {String} strType     'alert' 或 'confirm'
     * @param  {String} content     提示文字或者提示HTML片段
     * @param  {Object} options     提示可选参数
     * @return {Object}             返回当前<dialog>元素对象
     */
    const funRemind = function (dialog, strType, content, options) {
        if (!content) {
            return;
        }

        const isAlert = strType === 'alert';

        // 提示框的默认参数
        const defaults = {
            title: '',
            // 类型, 'remind', 'success', 'warning', 'danger', 或者任意 'custom'
            type: isAlert ? 'remind' : 'danger',
            buttons: isAlert ? [{}] : [{}, {}]
        };
        // 最终参数
        const objParams = {
            ...defaults,
            ...options
        };

        if (objParams.type === 'error' || objParams.type === 'fail') {
            objParams.type = 'danger';
        }
        if (objParams.type === 'primary') {
            objParams.type = 'remind';
        }

        // 按钮类型默认和弹框类型一致
        if (objParams.buttons.length && !objParams.buttons[0].type) {
            objParams.buttons[0].type = objParams.type;
            // 如果是自定义类型，则使用默认类型作为按钮类型
            if (/^remind|success|warning|danger$/.test(objParams.type) === false) {
                objParams.buttons[0].type = defaults.type;
            }
        }

        // 使用 template 解析，比 DOMParser 轻量，也不会有资源加载等副作用
        const eleTemplate = document.createElement('template');
        eleTemplate.innerHTML = content;
        const nodes = eleTemplate.content.childNodes;

        // 纯文本包裹一层段落，多节点包裹一层容器
        let strContent = content;

        if (nodes.length == 1) {
            if (nodes[0].nodeType === 3) {
                strContent = '<p class="' + CL.add('wrap') + '">' + content + '</p>';
            }
        } else {
            strContent = '<div class="' + CL.add('wrap') + '">' + content + '</div>';
        }

        // 主体内容更新
        strContent = '<div class="' + CL.add(objParams.type) + ' ' + CL.add(strType) + '">' + strContent + '</div>';

        dialog.setParams({
            width: 'auto',
            title: objParams.title,
            buttons: objParams.buttons,
            content: strContent
        });

        dialog.type = strType;

        // 已打开状态下直接 showModal 会报错，因此先静默关闭
        // 不派发 hide 事件，避免"打开前先触发一次关闭"的回调
        if (dialog.open) {
            dialog.isCloseSilent = true;
            dialog.close();
        }
        dialog.showModal();

        return dialog;
    };

    // 对弹框元素进行方法注册
    const funDialogRegist = function (dialog) {
        // 已经注册过，不重复处理
        if (dialog.isConnectedCallback) {
            return;
        }

        // 自定义的方法支持
        // 全新的remove和show方法
        // 新增hide, alert, confirm等方法
        if (dialog.getAttribute('is') == 'ui-dialog') {
            Object.defineProperties(dialog, funGetDialogMethods(() => ({
                // 劫持原生的open属性
                open: {
                    get () {
                        return this.hasAttribute('open');
                    },
                    set (value) {
                        this.toggleAttribute('open', value);
                    }
                },
                setParams: {
                    value: function (options) {
                        options = options || {};
                        Object.assign(this.params, options);

                        // 回调处理
                        // 重复设置时先移除之前的回调，避免事件叠加重复执行
                        ['show', 'hide', 'remove'].forEach((strType) => {
                            const strCamel = strType[0].toUpperCase() + strType.slice(1);
                            const funCallback = options['on' + strCamel];

                            if (typeof funCallback != 'function' || funCallback === NOOP) {
                                return;
                            }

                            // 元素上记录的回调，重复设置时用于移除
                            const strProp = 'callback' + strCamel;

                            if (this[strProp]) {
                                this.removeEventListener(strType, this[strProp]);
                            }

                            this[strProp] = function (event) {
                                funCallback.call(this, event);
                            };
                            this.addEventListener(strType, this[strProp]);
                        });

                        return this.params;
                    }
                },

                /**
                 * 弹框按钮的处理
                 * @returns {Object}  返回当前<dialog>元素
                 */
                button: {
                    value: function () {
                        const objParams = this.params;
                        const objElement = this.element;

                        // 清除之前的按钮内容和数据
                        objElement.footer.innerHTML = '';
                        // 元素数据清除
                        for (const keyElement in objElement) {
                            if (/^button/.test(keyElement)) {
                                delete objElement[keyElement];
                            }
                        }

                        // 按钮元素创建
                        objParams.buttons.forEach(function (objButton, numIndex) {
                            // objButton可能是null等
                            objButton = objButton || {
                                type: 'normal'
                            };

                            // 按钮类型和值的处理
                            let strType = objButton.type;
                            let strValue = objButton.value;

                            if (strType === 'remind' || (!strType && numIndex === 0)) {
                                strType = 'primary';
                            } else if (!strType && numIndex === 1) {
                                strType = 'normal';
                            }

                            if (!strValue) {
                                strValue = ['确定', '取消'][numIndex];
                            }

                            let eleButton = document.createElement('button');
                            if (objButton['for']) {
                                eleButton = document.createElement('label');
                                eleButton.setAttribute('for', objButton['for']);
                            } else if (objButton.form) {
                                eleButton.setAttribute('form', objButton.form);
                                eleButton.type = 'submit';
                            }
                            // 自定义的类名
                            if (objButton.className) {
                                eleButton.className = objButton.className;
                            }
                            // 按钮样式
                            eleButton.classList.add(CL.toString('button'));
                            if (strType) {
                                eleButton.setAttribute('data-type', strType);
                            }
                            // 按钮是否禁用
                            eleButton.disabled = Boolean(objButton.disabled);
                            // 按钮内容
                            eleButton.innerHTML = strValue;

                            // 放在底部元素中
                            objElement.footer.appendChild(eleButton);

                            // 对外暴露
                            objElement['button' + numIndex] = eleButton;
                        });

                        // 按钮事件
                        // 底部确定取消按钮
                        objParams.buttons.forEach((objButton, numIndex) => {
                            // objButton可能是null等
                            objButton = objButton || {};

                            const eleButton = objElement['button' + numIndex];

                            if (!eleButton || objButton['for'] || objButton.form) {
                                return;
                            }

                            let objEvents = objButton.events || {
                                click: () => {
                                    this[this.closeMode]();
                                }
                            };

                            if (typeof objEvents === 'function') {
                                objEvents = {
                                    click: objEvents
                                };
                            }

                            for (const strEventType in objEvents) {
                                eleButton.addEventListener(strEventType, (event) => {
                                    // 把实例对象传入
                                    event.dialog = this;
                                    // 事件执行
                                    objEvents[strEventType](event);
                                });
                            }

                            // 额外的focus事件支持
                            eleButton.addEventListener('focus', function () {
                                if (window.isKeyEvent) {
                                    this.style.outline = '';
                                } else {
                                    this.style.outline = 'none';
                                }
                            });
                        });

                        return this;
                    }
                },

                /**
                 * 固定结构元素的事件绑定
                 * @returns {Object}    返回当前<dialog>元素对象
                 */
                events: {
                    value: function () {
                        const objElement = this.element;

                        this.addEventListener('animationend', function (event) {
                            if (event.target.tagName.toLowerCase() === DIALOG) {
                                this.classList.remove(CL.add('animation'));
                            }
                        });

                        // 原生关闭（ESC、form method="dialog"、外部调用 close 方法等）
                        // 统一同步 hide 事件，避免只有 hide() 才会有回调
                        this.addEventListener('close', function () {
                            // hide() 主动关闭时已经派发过 hide 事件
                            if (this.isCloseSilent) {
                                this.isCloseSilent = false;
                                return;
                            }

                            this.dispatchEvent(new CustomEvent('hide', {
                                detail: {
                                    type: 'ui-dialog'
                                }
                            }));
                        });

                        // 关闭弹框按钮
                        const eleClose = objElement.close;
                        if (eleClose) {
                            eleClose.addEventListener('click', () => {
                                // 有其他可ESC元素存在时候，弹框不关闭
                                const eleActiveElement = document.activeElement;
                                const attrActiveElement = eleActiveElement.getAttribute('data-target');
                                let eleTargetElement = null;

                                if (attrActiveElement) {
                                    eleTargetElement = document.getElementById(attrActiveElement);
                                }

                                // 如果是其他元素的键盘访问
                                if (window.isKeyEvent && eleTargetElement && eleActiveElement !== eleClose && document.querySelector('a[data-target="' + attrActiveElement + '"],input[data-target="' + attrActiveElement + '"],button[data-target="' + attrActiveElement + '"]') && eleTargetElement.clientWidth > 0) {
                                    return;
                                }

                                // 关闭弹框
                                this[this.closeMode]();
                            });
                        }

                        this.dispatchEvent(new CustomEvent('DOMContentLoaded'));

                        return this;
                    }
                },

                /**
                 * alert类型的弹框，默认仅一个“确定”按钮
                 * @param  {String} content    提示文字或者提示HTML片段
                 * @param  {Object} options    提示可选参数
                 * @return {Object}            返回当前<dialog>元素对象
                 */
                alert: {
                    value: function (content, options) {
                        return funRemind(this, 'alert', content, options);
                    }
                },

                /**
                 * confirm类型的弹框，默认有一个“确定”和一个“取消”按钮
                 * @param  {String} content    提示文字或者提示HTML片段
                 * @param  {Object} options    提示可选参数
                 * @return {Object}            返回当前<dialog>元素对象
                 */
                confirm: {
                    value: function (content, options) {
                        return funRemind(this, 'confirm', content, options);
                    }
                },

                /**
                 * loading弹框，通常用在ajax请求之前使用
                 * loading结束后可以直接调用弹框实例的open()方法显示
                 * @return {Object} 返回当前实例对象
                 */
                loading: {
                    value: function () {
                        const objElement = this.element;

                        this.params.content = '<ui-loading rows="10" size="3"></ui-loading>';
                        // 显示loading样式
                        objElement.dialog.classList.add(CL.add('loading'));

                        // 已打开状态下直接 showModal 会报错，因此先静默关闭
                        // 不派发 hide 事件，避免"打开前先触发一次关闭"的回调
                        if (this.open) {
                            this.isCloseSilent = true;
                            this.close();
                        }
                        this.showModal();

                        return this;
                    }
                },

                /**
                 * 内容赋值
                 */
                content: {
                    get () {
                        return this.params.content;
                    },
                    set (content) {
                        // 让直接设置content时候可以和params.content数据保持一致
                        if (content != this.params.content) {
                            this.params.content = content;
                            return;
                        }

                        const eleBody = this.element.body;
                        const eleDialog = this.element.dialog;
                        // 去除可能的loading类名
                        eleDialog.classList.remove(CL.add('loading'));
                        // content可以是函数
                        if (typeof content == 'function') {
                            content = content();
                        } else if (typeof content == 'string' && /^#?\w+(?:[-_]\w+)*$/i.test(content)) {
                            // 如果是字符串
                            // 如果是选择器，仅支持ID选择器
                            const eleMatch = document.querySelector(content);
                            if (eleMatch) {
                                if (eleMatch.matches('textarea')) {
                                    content = eleMatch.value;
                                } else if (eleMatch.matches('script')) {
                                    content = eleMatch.innerHTML;
                                } else {
                                    content = eleMatch;
                                }
                            }
                        }

                        // 原生内容弹框，主体元素可能是游离状态
                        // 此时把原有内容认为是主体内容，纳入到主体元素中
                        if (!eleDialog.contains(eleBody)) {
                            [...eleDialog.childNodes].forEach(node => {
                                // 跳过组件自身创建的元素
                                if (node === this.element.close || node === this.element.title || node === this.element.footer) {
                                    return;
                                }
                                eleBody.append(node);
                            });
                            // 插入位置在底部元素之前，保证按钮始终在最下方
                            if (this.element.footer && eleDialog.contains(this.element.footer)) {
                                eleDialog.insertBefore(eleBody, this.element.footer);
                            } else {
                                eleDialog.append(eleBody);
                            }
                        }

                        // 基于内容的数据类型，使用不同的默认的弹框关闭方式
                        this.closeMode = typeof content == 'string' ? 'remove' : 'hide';

                        // 是隐藏模式，则eleBody里面的内容保护出来
                        // 主要是使用content语法替换内容时候用到，这段代码一般不会执行到
                        if (this.closeMode == 'hide' && eleBody.innerHTML) {
                            const eleProtect = document.createElement('div');
                            eleProtect.setAttribute('hidden', '');
                            // 遍历并转移
                            // 注意：childNodes 是实时集合，边遍历边移动会漏掉节点
                            [...eleBody.childNodes].forEach(node => {
                                eleProtect.appendChild(node);
                            });
                            // 保护到页面中
                            document.body.appendChild(eleProtect);
                        }

                        // 清空主内容区域的内容
                        eleBody.innerHTML = '';

                        if (this.closeMode == 'remove') {
                            eleBody.innerHTML = content;
                        } else {
                            const eleContentParent = content.parentElement;
                            const isParentHidden = eleContentParent && eleContentParent.matches('div[hidden]');
                            // 弹框中显示
                            eleBody.appendChild(content);
                            // 如果原父级是隐藏div，该div删除
                            if (isParentHidden && eleContentParent.innerHTML.trim() === '') {
                                eleContentParent.remove();
                            }
                            // 如果content是隐藏的则显示
                            if (content.nodeType === 1 && getComputedStyle(content).display == 'none') {
                                content.removeAttribute('hidden');
                                content.style.display = '';
                                // 如果此时元素的display状态还是none，则设置为浏览器初始display值
                                if (getComputedStyle(content).display == 'none') {
                                    content.style.display = 'revert';
                                }
                            }
                        }
                    }
                },

                /**
                 * 弹框显示
                 * @returns    当前<dialog>元素
                 */
                show: {
                    value: function () {
                        // 已经显示，无需重复处理
                        if (this.open) {
                            return this;
                        }

                        this.classList.add(CL.add('animation'));

                        HTMLDialogElement.prototype.show.call(this);

                        // 面板显示
                        this.zIndex();

                        this.dispatchEvent(new CustomEvent('show', {
                            detail: {
                                type: 'ui-dialog'
                            }
                        }));

                        return this;
                    }
                },

                /**
                 * 弹框隐藏
                 * @returns    当前<dialog>元素
                 */
                hide: {
                    value: function () {
                        // 已经隐藏，无需重复处理
                        if (!this.open) {
                            return this;
                        }

                        // 标记此次原生 close 事件不需要再次派发 hide
                        this.isCloseSilent = true;
                        this.close();

                        this.dispatchEvent(new CustomEvent('hide', {
                            detail: {
                                type: 'ui-dialog'
                            }
                        }));

                        return this;
                    }
                },

                /**
                 * 弹框移除
                 * @returns    当前<dialog>元素
                 */
                remove: {
                    value: function () {
                        if (this.open) {
                            this.hide();
                        }

                        if (this.isConnected) {
                            Element.prototype.remove.call(this);
                        }

                        this.dispatchEvent(new CustomEvent('remove', {
                            detail: {
                                type: 'ui-dialog'
                            }
                        }));

                        return this;
                    }
                },

                /**
                 * 弹框元素zIndex实时最大化
                 * :modal 弹框在 top layer 中，天然位于最上层，无需计算
                 * @returns 当前<dialog>元素
                 */
                zIndex: {
                    value: function () {
                        if (funIsModal(this)) {
                            return this;
                        }

                        // 用来对比的层级，也是最小层级
                        let numZIndexNew = 19;

                        // 只对<body>子元素进行层级最大化计算处理
                        [...document.body.children].forEach((eleChild) => {
                            // 自身以及脚本、样式等元素不参与层级计算
                            if (this === eleChild || /^(script|style|link|meta|template)$/i.test(eleChild.tagName)) {
                                return;
                            }

                            const objStyleChild = window.getComputedStyle(eleChild);
                            const numZIndexChild = objStyleChild.zIndex * 1;

                            if (numZIndexChild && objStyleChild.display !== 'none') {
                                numZIndexNew = Math.max(numZIndexChild + 1, numZIndexNew);
                            }
                        });

                        // 当前层级
                        const numZIndexTarget = window.getComputedStyle(this).zIndex * 1;

                        if (numZIndexNew !== numZIndexTarget) {
                            this.style.zIndex = numZIndexNew;
                        }

                        return this;
                    }
                }
            })));

            // 重置 removeAttribute、setAttribute 和 toggleAttribute 方法
            // 如果是 open 属性，不允许直接设置
            dialog.removeAttribute = function (name) {
                if (name == 'open') {
                    dialog.hide();
                    return;
                }
                HTMLElement.prototype.removeAttribute.call(this, name);
            };
            dialog.setAttribute = function (name, value) {
                if (name == 'open') {
                    dialog.toggleAttribute('open', true);
                    return;
                }
                HTMLElement.prototype.setAttribute.call(this, name, value);
            }
            dialog.toggleAttribute = function (name, force) {
                if (name == 'open') {
                    const value = force !== undefined ? force : !dialog.open;
                    // 有open属性，显示
                    if (value) {
                        if (this.hasAttribute('modal')) {
                            this.showModal();
                        } else {
                            this.show();
                        }
                    } else {
                        this.hide();
                    }

                    return;
                }
                HTMLElement.prototype.toggleAttribute.call(this, name, force);
            }

            // 暴露的参数
            // 并观察参数变化
            dialog.params = new Proxy(dialog.params || {}, {
                get (target, prop) {
                    return target[prop];
                },
                set (target, prop, value) {
                    if (!dialog.element) {
                        return true;
                    }

                    // 赋值前的原值，用于判断是否需要重建DOM
                    const oldValue = target[prop];
                    // 赋值
                    target[prop] = value;

                    // 拦截
                    if (prop == 'title' && dialog.element.title) {
                        dialog.element.title.innerHTML = value;
                        // 原生内容弹框，标题元素可能不在文档中，需要补插入
                        if (dialog.element.title.innerHTML && !dialog.contains(dialog.element.title)) {
                            dialog.prepend(dialog.element.title);
                        }
                    } else if (prop == 'content') {
                        dialog.content = value;
                    } else if (prop == 'buttons') {
                        // 按钮数据没有变化则无需重建
                        if (oldValue !== value) {
                            dialog.button();
                            // 原生内容弹框，底部元素可能不在文档中，需要补插入
                            if (dialog.params.buttons.length && !dialog.contains(dialog.element.footer)) {
                                dialog.append(dialog.element.footer);
                            }
                        }
                    } else if (prop == 'closable' && dialog.element.close) {
                        dialog.element.close.style.display = value ? '' : 'none';
                    } else if (dialog.element.dialog && (prop == 'width' || prop == 'height')) {
                        const eleDialog = dialog.element.dialog;
                        eleDialog.classList.remove(CL.add('stretch'));
                        // 纯数值认为是px长度
                        if (value !== '' && Number(value) == value) {
                            eleDialog.style[prop] = value + 'px';
                        } else if (prop == 'height' && value == 'stretch') {
                            eleDialog.classList.add(CL.add(value));
                        } else {
                            if (value == 'auto') {
                                value = '';
                            }
                            eleDialog.style[prop] = value;
                        }
                    }

                    return true;
                }
            });

            // 弹框主要元素的创建
            // 1. 主体
            const eleDialog = dialog;
            eleDialog.classList.add(CL);

            // 2. 标题
            const eleTitle = document.createElement('h4');
            eleTitle.classList.add(CL.add('title'));
            eleTitle.innerHTML = dialog.title;
            dialog.removeAttribute('title');

            // 3. 关闭按钮
            // 随机id，ESC快捷键关闭弹框用到
            const strIdClose = ('lulu_' + Math.random()).replace('0.', '');
            // 关闭按钮元素创建
            const eleClose = document.createElement('button');
            eleClose.textContent = '关闭';
            eleClose.classList.add(CL.add('close'), 'ESC');
            eleClose.id = strIdClose;
            // 无障碍支持
            eleClose.setAttribute('data-target', strIdClose);

            // 4. 主体内容元素
            const eleBody = document.createElement('div');
            eleBody.classList.add(CL.add('body'));

            // 5. 底部元素
            const eleFooter = document.createElement('div');
            eleFooter.classList.add(CL.add('footer'));

            // 暴露元素
            dialog.element = Object.assign(dialog.element || {}, {
                dialog: eleDialog,
                close: eleClose,
                title: eleTitle,
                body: eleBody,
                footer: eleFooter
            });

            // 下面是主体元素的创建
            // 如果默认弹框里面就有文本节点或元素节点
            const nodesOriginDialog = [...dialog.childNodes].filter(node => node.nodeType == 1 || node.nodeType == 3);

            // 则不参与任何组装
            if (!nodesOriginDialog.length) {
                // 元素插入
                // 组装
                eleDialog.append(eleClose, eleTitle, eleBody, eleFooter);
            } else {
                eleDialog.prepend(eleClose);
                if (eleTitle.innerHTML) {
                    eleDialog.prepend(eleTitle);
                }
            }


            // 参数处理，如果有
            const strParams = dialog.dataset.params || dialog.getAttribute('params');

            if (strParams && /{/.test(strParams)) {
                try {
                    const objParams = (new Function('return ' + strParams))();
                    if (nodesOriginDialog.length) {
                        if (objParams.buttons) {
                            eleDialog.append(eleFooter);
                        }
                        if (objParams.title && !eleDialog.contains(eleTitle)) {
                            eleDialog.prepend(eleTitle);
                        }
                    }
                    // 参数设置
                    dialog.setParams(objParams);
                } catch (e) {
                    console.error(e);
                }
            } 

            // 默认模式是关闭
            // 如果 content 设置时已经确定了关闭方式（例如字符串内容对应移除），则不覆盖
            if (!dialog.closeMode) {
                dialog.closeMode = 'hide';
            }
            // 事件
            dialog.events();
        }

        // 回调
        dialog.dispatchEvent(new CustomEvent('connected', {
            detail: {
                type: 'ui-dialog'
            }
        }));

        // 设置定义完毕标志量
        dialog.setAttribute('defined', '');

        dialog.isConnectedCallback = true;
    };

    // 弹框观察并注册
    const funDialogInitAndWatching = function () {
        document.querySelectorAll('dialog').forEach(item => {
            funDialogRegist(item);
        });

        // 观察<dialog>元素载入页面
        const observerTips = new MutationObserver(function (mutationsList) {
            mutationsList.forEach(function (mutation) {
                mutation.addedNodes.forEach(function (eleAdd) {
                    // 只有元素节点才可能包含<dialog>
                    if (eleAdd.nodeType !== 1) {
                        return;
                    }

                    if (eleAdd.matches('dialog')) {
                        funDialogRegist(eleAdd);
                        return;
                    }

                    // 脚本、样式等元素不可能包含<dialog>，无需查询
                    if (/^(script|style|link|meta|template)$/i.test(eleAdd.tagName)) {
                        return;
                    }

                    eleAdd.querySelectorAll('dialog').forEach(item => {
                        funDialogRegist(item);
                    });
                });
            });
        });

        observerTips.observe(document.body, {
            childList: true,
            subtree: true
        });
    };

    // 注册页面中已有的<dialog>元素，并监听后续动态插入的<dialog>
    if (document.readyState != 'loading') {
        funDialogInitAndWatching();
    } else {
        window.addEventListener('DOMContentLoaded', funDialogInitAndWatching);
    }

    return Component;
})();


// 为了直接使用
window.Dialog = Dialog;

// 可以 import
export default Dialog;
