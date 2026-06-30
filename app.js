// ==================================================
// [ النواة التنفيذية: محاكاة قواعد البيانات ]
// ==================================================
const DB = JSON.parse(localStorage.getItem('agencyDB')) || { users: [], orders: [], designs: [] };

// تحميل التصاميم الافتراضية لأول مرة
if(DB.designs.length === 0) {
    DB.designs = [
        { id: 'd1', title: 'متجر أزياء فاخر', desc: 'واجهة حديثة مع خاصية السلة', price: 300 },
        { id: 'd2', title: 'لوحة تحكم ذكية', desc: 'إحصائيات حية بنظام Dark Mode', price: 450 },
        { id: 'd3', title: 'موقع عقارات متكامل', desc: 'محرك بحث متقدم مع خرائط', price: 500 }
    ];
    saveDB();
}

let currentUser = null;
let adminClicks = 0;

function saveDB() { localStorage.setItem('agencyDB', JSON.stringify(DB)); }

// [ فحص رابط الإحالة ]
const urlParams = new URLSearchParams(window.location.search);
const refCode = urlParams.get('ref');

// --- 1. المصادقة ---
function toggleAuth() { document.getElementById('auth-section').classList.toggle('hidden'); }

function register() {
    const user = document.getElementById('reg-user').value.trim();
    const pass = document.getElementById('reg-pass').value.trim();
    const ref = document.getElementById('reg-ref').value.trim() || refCode; // يلتقط الرابط تلقائياً
    
    if(!user || !pass) return alert('املأ جميع الحقول');
    if(DB.users.find(u => u.username === user)) return alert('اسم المستخدم موجود');

    const newUser = {
        username: user, password: pass, 
        refCode: user + Math.floor(Math.random()*10000),
        referredBy: ref || null, // من جلبه؟
        usdtAddress: '', balance: 0 // رصيد العمولة (للوسطاء فقط)
    };
    DB.users.push(newUser);
    saveDB();
    alert('تم تسجيلك بنجاح!');
    loginDirect(user, pass);
}

function login() {
    const user = document.getElementById('login-user').value.trim();
    const pass = document.getElementById('login-pass').value.trim();
    loginDirect(user, pass);
}

function loginDirect(user, pass) {
    const found = DB.users.find(u => u.username === user && u.password === pass);
    if(!found) return alert('بيانات غير صحيحة');
    currentUser = found;
    document.getElementById('status-bar').innerText = `مرحباً، ${currentUser.username}`;
    document.getElementById('auth-btn').innerText = 'تسجيل خروج';
    document.getElementById('auth-btn').onclick = () => window.location.href = '/';
    document.getElementById('main-content').classList.remove('hidden');
    document.getElementById('auth-section').classList.add('hidden');
    
    document.getElementById('my-ref').innerText = currentUser.refCode;
    if(currentUser.usdtAddress) document.getElementById('aff-usdt').value = currentUser.usdtAddress;
    
    renderGallery();
    renderOrders();
}

// --- 2. إعدادات المحفظة للوسيط ---
function updateUSDT() {
    if(!currentUser) return;
    currentUser.usdtAddress = document.getElementById('aff-usdt').value.trim();
    saveDB();
    console.log(`[SYSTEM]: تم تحديث محفظة ${currentUser.username}: ${currentUser.usdtAddress}`);
}

// --- 3. معرض التصاميم ---
function renderGallery() {
    const el = document.getElementById('gallery');
    el.innerHTML = DB.designs.map(d => `
        <div class="glass-card" style="text-align:center; cursor:pointer;">
            <div style="height:100px; background:linear-gradient(135deg, #f093fb, #f5576c); border-radius:10px; margin-bottom:10px;"></div>
            <h4>${d.title}</h4>
            <p style="color:#aaa; font-size:0.9rem;">${d.desc}</p>
            <span class="badge">${d.price} USDT</span><br>
            <button style="margin-top:10px; font-size:0.9rem;" onclick="createOrder('${d.id}')">طلب التصميم</button>
        </div>
    `).join('');
}

// --- 4. إنشاء طلب وفتح الدردشة (P2P) ---
function createOrder(designId) {
    if(!currentUser) return alert('يجب تسجيل الدخول أولاً');
    const design = DB.designs.find(d => d.id === designId);
    const orderId = 'ORD-' + Date.now();
    
    const order = {
        id: orderId,
        client: currentUser.username,
        refBy: currentUser.referredBy, // مهم جداً للعمولة
        designTitle: design.title,
        price: design.price,
        isFrozen: true, // التجميد! (لن يتم الإرسال إلا بعد الدفع)
        status: 'awaiting_payment',
        deliveredLink: 'https://github.com/your-user/your-project', // رابط المشروع
        chat: [{ sender: 'system', text: `مرحباً! هذا الطلب خاص بـ "${design.title}". ناقش تفاصيل تصميمك هنا.` }]
    };
    DB.orders.push(order);
    saveDB();
    renderOrders();
}

// --- 5. عرض الطلبات والدردشة ---
function renderOrders() {
    const el = document.getElementById('orders-list');
    let userOrders = DB.orders.filter(o => o.client === currentUser.username);

    if(userOrders.length === 0) {
        el.innerHTML = `<div class="glass-card" style="text-align:center;color:#555;">لا توجد طلبات حالية.</div>`;
        return;
    }

    el.innerHTML = userOrders.map(o => `
        <div class="glass-card" style="border-color: ${o.isFrozen ? 'var(--danger)' : 'var(--success)'};">
            <div style="display:flex; justify-content:space-between;">
                <strong>${o.designTitle}</strong>
                <span class="${o.isFrozen ? 'status-frozen' : 'status-active'}">${o.isFrozen ? '❄️ مجمد' : '✅ مفتوح'}</span>
            </div>
            <p>السعر: <span class="badge">${o.price} USDT</span></p>
            
            <!-- قناة الدردشة الخاصة بالطلب -->
            <div class="chat-box" id="chat-${o.id}">
                ${o.chat.map(m => `<div class="msg ${m.sender === 'me' ? 'me' : ''}">${m.text}</div>`).join('')}
            </div>
            <div style="display:flex; gap:10px;">
                <input type="text" id="chat-in-${o.id}" placeholder="اكتب تفاصيل الطلب..." style="flex:1;">
                <button onclick="sendChat('${o.id}')" style="font-size:0.8rem;">إرسال</button>
            </div>
            
            <hr>
            <!-- آلية الدفع والتجميد الذكي -->
            ${o.isFrozen ? `
                <p style="font-size:0.9rem; color:var(--danger);">⚠️ الموقع مجمد ريثما يتم استلام المبلغ.</p>
                <div style="display:flex; gap:10px;">
                    <button onclick="simulatePayment('${o.id}')" style="background:#ffa502; width:100%;">💳 محاكاة الدفع (USDT)</button>
                </div>
            ` : `
                <p style="color:var(--success);">تم فك التجميد! الموقع جاهز للتسليم.</p>
                <button class="btn" style="background:var(--success); color:#000; width:100%;" onclick="releaseOrder('${o.id}')">🚀 تسليم الموقع (يطلق العمولة 7%)</button>
            `}
        </div>
    `).join('');
}

// --- 6. الدردشة ---
function sendChat(orderId) {
    const input = document.getElementById(`chat-in-${orderId}`);
    if(!input.value) return;
    const order = DB.orders.find(o => o.id === orderId);
    order.chat.push({ sender: 'me', text: input.value });
    saveDB();
    input.value = '';
    renderOrders();
    setTimeout(() => { 
        const chatBox = document.getElementById(`chat-${orderId}`);
        if(chatBox) chatBox.scrollTop = chatBox.scrollHeight; 
    }, 100);
}

// --- 7. محاكاة استلام الدفع ---
function simulatePayment(orderId) {
    alert('محاكاة: تم استلام المبلغ (USDT) في محفظة الوكالة.');
    const order = DB.orders.find(o => o.id === orderId);
    order.isFrozen = false; // يتحول إلى غير مجمد
    order.status = 'paid';
    saveDB();
    renderOrders();
    alert('تم فك التجميد تلقائياً. اضغط على زر "تسليم الموقع" لاستلام العمولة.');
}

// --- 8. زر الوكيل: تسليم الموقع وتوزيع العمولة 7% ---
function releaseOrder(orderId) {
    if(!confirm('هل أنت متأكد من تسليم الموقع؟ سيتم صرف عمولة 7% للوسيط.')) return;

    const order = DB.orders.find(o => o.id === orderId);
    const affiliate = DB.users.find(u => u.username === order.refBy);
    
    if(!affiliate) {
        alert('تم تسليم الموقع (لا يوجد وسيط مسجل لهذا الطلب).');
    } else {
        if(!affiliate.usdtAddress) {
            alert('⚠️ لم يقم الوسيط بتسجيل عنوان USDT الخاص به! (لن نستطيع صرف العمولة له حتى يضيف عنوانه في قسم الإحالة).');
        } else {
            const commission = (order.price * 0.07).toFixed(2);
            affiliate.balance += parseFloat(commission);
            saveDB();
            alert(`✅ تم التسليم! تم إيداع مبلغ ${commission} USDT في محفظة الوسيط "${affiliate.username}" (${affiliate.usdtAddress}).`);
        }
    }
    
    order.isFrozen = false;
    order.status = 'delivered';
    saveDB();
    renderOrders();
}

// --- 9. بوابة المسؤول السرية (7 نقرات + كلمة سر) ---
function adminTrigger() {
    adminClicks++;
    if(adminClicks >= 7) {
        document.getElementById('admin-panel').classList.remove('hidden');
        adminClicks = 0;
    }
}
function verifyAdmin() {
    const pass = document.getElementById('admin-pass').value;
    if(pass === '1you101') {
        document.getElementById('admin-content').classList.remove('hidden');
        document.getElementById('admin-logs').innerText = JSON.stringify(DB, null, 2);
    } else {
        alert('كلمة مرور خاطئة!');
    }
}

// تشغيل فوري لمحاكاة نظام الإحالة عند التحميل
if(refCode) {
    document.getElementById('reg-ref').value = refCode;
    document.getElementById('status-bar').innerText = `تم التعرف على الوسيط: ${refCode}`;
}