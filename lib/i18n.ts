export type Lang = "ar" | "en";

/** UI string dictionary. Product names live in lib/products.ts (bilingual). */
export const dict = {
  // Header / nav
  "nav.home": { ar: "الرئيسية", en: "Home" },
  "nav.store": { ar: "المتجر", en: "Store" },
  "nav.orders": { ar: "طلباتي", en: "My Orders" },
  "nav.favorites": { ar: "المفضلة", en: "Favorites" },
  "brand.name": { ar: "رفوف", en: "rofoof" },

  // Toggles / aria
  "toggle.dark": { ar: "داكن", en: "Dark" },
  "toggle.light": { ar: "فاتح", en: "Light" },
  "toggle.lang": { ar: "English", en: "العربية" },
  "aria.search": { ar: "بحث", en: "Search" },
  "aria.favorites": { ar: "المفضلة", en: "Favorites" },
  "aria.cart": { ar: "السلة", en: "Cart" },
  "aria.menu": { ar: "القائمة", en: "Menu" },
  "aria.close": { ar: "إغلاق", en: "Close" },

  // Ticker
  "ticker.line": {
    ar: "ستكرات · بروشات · ميداليات · بوسترات — توصيل لجميع محافظات العراق",
    en: "Stickers · Brooches · Medals · Posters — delivery to all Iraqi provinces",
  },
  "ticker.promo": {
    ar: "كود خصم ROFOOF10 — بوسترات ميكو × تيتو متوفرة الآن",
    en: "Use code ROFOOF10 — Miku × Teto posters available now",
  },

  // Hero
  "hero.title": {
    ar: "منتجات صناعة عراقية",
    en: "Iraqi-made products",
  },
  "hero.desc": {
    ar: " ستكرات, ميداليات, بروشات, بوسترات لكل اهتماماتكم ♥",
    en: "Stickers, medals, brooches & posters for all your interests ♥",
  },
  "hero.shop": { ar: "تسوّق الآن", en: "Shop now" },
  "hero.track": { ar: "تتبّع طلبك", en: "Track order" },
  "stat.followers": { ar: "متابع", en: "Followers" },
  "stat.products": { ar: "منتج", en: "Products" },
  "stat.sales": { ar: "المبيعات", en: "Sales" },

  // Sections
  "section.bestsellers": { ar: "الأكثر طلباً", en: "Best sellers" },
  "section.fresh": { ar: "وصل حديثاً", en: "Just landed" },

  // Delivery notice (home page, directly under the hero)
  "delivery.title": {
    ar: "يطبق خصم توصيل",
    en: "A delivery discount applies",
  },
  "delivery.flat": { ar: "بحد ادنى للطلب", en: "Minimum order value" },
  "section.track": { ar: "تتبّع طلبك", en: "Track your order" },
  "section.viewAll": { ar: "عرض الكل", en: "View all" },

  // Categories
  "cat.all": { ar: "الكل", en: "All" },
  "cat.stickers": { ar: "ستكرات", en: "Stickers" },
  "cat.posters": { ar: "بوسترات", en: "Posters" },
  "cat.brooches": { ar: "بروشات", en: "Brooches" },
  "cat.medals": { ar: "ميداليات 3D", en: "3D Medals" },

  // Fandoms (filter)
  "fandom.label": { ar: "الفئة", en: "Fandom" },
  "fandom.all": { ar: "الكل", en: "All" },
  "fandom.gaming": { ar: "قيمنق", en: "Gaming" },
  "fandom.anime": { ar: "أنمي", en: "Anime" },
  "fandom.memes": { ar: "ميمز", en: "Memes" },
  "fandom.local": { ar: "محلي", en: "Local" },

  // Badges
  "badge.bestseller": { ar: "الأكثر طلباً", en: "Bestseller" },
  "badge.new": { ar: "جديد", en: "New" },
  "badge.waterproof": { ar: "مقاوم للماء", en: "Waterproof" },
  "badge.soldout": { ar: "نفد المخزون", en: "Sold out" },

  // Store toolbar
  "store.title": { ar: "المتجر", en: "Store" },
  "store.tagline": { ar: "كل أقسام رفوف في مكان واحد", en: "Every section of rofoof in one place" },
  "store.searchPlaceholder": { ar: "ابحث عن منتج…", en: "Search products…" },
  "store.filter": { ar: "تصفية", en: "Filter" },
  "store.waterproofOnly": { ar: "مقاوم للماء", en: "Waterproof" },
  "store.maxPrice": { ar: "أعلى سعر", en: "Max price" },
  "store.results": { ar: "منتج", en: "products" },
  "store.empty": { ar: "لا توجد منتجات مطابقة", en: "No matching products" },
  "store.emptyHint": {
    ar: "جرّب تعديل الفلاتر أو البحث",
    en: "Try adjusting filters or search",
  },
  "store.clear": { ar: "مسح الفلاتر", en: "Clear filters" },
  "store.sort": { ar: "ترتيب", en: "Sort" },
  "sort.popular": { ar: "الأكثر رواجاً", en: "Most popular" },
  "sort.priceAsc": { ar: "السعر: الأقل", en: "Price: low to high" },
  "sort.priceDesc": { ar: "السعر: الأعلى", en: "Price: high to low" },
  "sort.newest": { ar: "الأحدث", en: "Newest" },

  // Product card / quick view
  "product.add": { ar: "أضف للسلة", en: "Add to cart" },
  "product.added": { ar: "أُضيف ✓", en: "Added ✓" },
  "product.soldout": { ar: "نفد المخزون", en: "Sold out" },
  "product.notes": {
    ar: "ملاحظات / نص مخصص لهذا المنتج",
    en: "Notes / custom text for this product",
  },
  "product.notesPlaceholder": {
    ar: "اكتب هنا أي نص أو تعليمات خاصة…",
    en: "Write any custom text or instructions…",
  },
  "product.quantity": { ar: "الكمية", en: "Quantity" },
  "product.related": { ar: "منتجات مشابهة", en: "You may also like" },

  // Cart drawer
  "cart.title": { ar: "السلة", en: "Cart" },
  "cart.empty": { ar: "السلة فارغة", en: "Your cart is empty" },
  "cart.emptyHint": {
    ar: "أضف بعض المنتجات لتبدأ",
    en: "Add some products to get started",
  },
  "cart.browse": { ar: "تصفّح المتجر", en: "Browse store" },
  "cart.subtotal": { ar: "المجموع الفرعي", en: "Subtotal" },
  "cart.delivery": { ar: "التوصيل", en: "Delivery" },
  "cart.deliveryNote": {
    ar: "يُحتسب عند التأكيد",
    en: "Calculated at confirmation",
  },
  "cart.total": { ar: "الإجمالي", en: "Total" },
  "cart.checkout": {
    ar: "إتمام الطلب عبر واتساب",
    en: "Checkout via WhatsApp",
  },
  "cart.remove": { ar: "حذف", en: "Remove" },
  "cart.items": { ar: "عنصر", en: "items" },

  // Tracker steps
  "step.pending": { ar: "بانتظار التأكيد", en: "Pending" },
  "step.accepted": { ar: "مقبول", en: "Accepted" },
  "step.preparing": { ar: "قيد التجهيز", en: "Preparing" },
  "step.shipping": { ar: "بالطريق", en: "On the way" },
  "step.delivered": { ar: "تم التوصيل", en: "Delivered" },

  // Order statuses
  "status.review": { ar: "قيد المراجعة", en: "Under review" },
  "status.accepted": { ar: "تم القبول", en: "Accepted" },
  "status.preparing": { ar: "قيد التجهيز", en: "Preparing" },
  "status.shipped": { ar: "تم الشحن", en: "Shipped" },
  "status.delivered": { ar: "تم التسليم", en: "Delivered" },

  // Orders page
  "orders.title": { ar: "طلباتي", en: "My Orders" },
  "orders.subtitle": {
    ar: "كل طلباتك ومتابعة حالتها في مكان واحد",
    en: "All your orders and their status in one place",
  },
  "orders.tracking": { ar: "رقم التتبّع", en: "Tracking no." },
  "orders.empty": { ar: "لا توجد طلبات بعد", en: "No orders yet" },
  // Guest order tracking (no account → look one order up by ID + phone)
  "orders.trackTitle": { ar: "تتبّع طلبك", en: "Track your order" },
  "orders.trackSubtitle": {
    ar: "أدخل رقم الطلب ورقم هاتفك للاطّلاع على آخر حالة لشرائك.",
    en: "Enter your Order ID and phone to check the latest status of your purchase.",
  },
  "orders.trackCodeLabel": { ar: "رقم الطلب", en: "Order ID" },
  "orders.trackCodePlaceholder": {
    ar: "الرقم الظاهر في تأكيد طلبك",
    en: "The code from your order confirmation",
  },
  "orders.trackPhoneLabel": { ar: "رقم الهاتف", en: "Phone number" },
  "orders.trackPhoneHint": {
    ar: "لحمايتك، أدخل رقم الهاتف الذي استخدمته عند الطلب.",
    en: "For your security, enter the phone number you used on the order.",
  },
  "orders.trackButton": { ar: "تتبّع الطلب", en: "Track order" },
  "orders.trackingLoad": { ar: "جارٍ البحث…", en: "Searching…" },
  "orders.trackNotFound": {
    ar: "لم نعثر على طلب بهذا الرقم ورقم الهاتف. تأكّد منهما وحاول مجدداً.",
    en: "No order matches that ID and phone. Double-check both and try again.",
  },
  "orders.trackAnother": { ar: "تتبّع طلب آخر", en: "Track another order" },
  "orders.trackCancelledTitle": {
    ar: "تم إلغاء طلبك",
    en: "Your order was cancelled",
  },
  "orders.trackCancelledHint": {
    ar: "تم إلغاء الطلب بنجاح. يمكنك تقديم طلب جديد في أي وقت.",
    en: "The order was cancelled successfully. You can place a new order anytime.",
  },
  "orders.guestSignInPrompt": {
    ar: "لديك حساب؟ سجّل الدخول لعرض كل طلباتك تلقائياً.",
    en: "Have an account? Sign in to see all your orders automatically.",
  },
  // Guest checkout — account benefits card
  "guest.title": {
    ar: "أنشئ حساباً لتجربة أفضل",
    en: "Create an account for a better experience",
  },
  "guest.subtitle": {
    ar: "يمكنك المتابعة كضيف، لكن إنشاء حساب يمنحك مزايا إضافية.",
    en: "You can continue as a guest, but creating an account unlocks additional features.",
  },
  "guest.benefitWishlist": {
    ar: "احفظ منتجاتك في المفضّلة",
    en: "Save products to your wishlist",
  },
  "guest.benefitAutofill": {
    ar: "تعبئة معلوماتك تلقائياً في طلباتك القادمة",
    en: "Auto-fill your info during future checkouts",
  },
  "guest.benefitOrders": {
    ar: "عرض ومتابعة كل طلباتك تلقائياً",
    en: "Automatically view and track all your orders",
  },
  "guest.benefitProfile": {
    ar: "ملف شخصي وإدارة كاملة لحسابك",
    en: "Personal profile and account management",
  },
  "guest.benefitFaster": {
    ar: "تجربة شراء أسرع",
    en: "Faster checkout experience",
  },
  "guest.continueAsGuest": { ar: "المتابعة كضيف", en: "Continue as guest" },
  "guest.signIn": {
    ar: "تسجيل الدخول / إنشاء حساب",
    en: "Sign in / Create account",
  },
  // Install app (PWA) banner
  "pwa.title": { ar: "ثبّت تطبيق رفوف", en: "Install the rofoof app" },
  "pwa.hint": {
    ar: "وصول أسرع من شاشتك الرئيسية",
    en: "Faster access from your home screen",
  },
  "pwa.install": { ar: "تثبيت", en: "Install" },
  "pwa.iosHint": {
    ar: "اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»",
    en: "Tap Share, then “Add to Home Screen”",
  },
  "pwa.iosGuide": { ar: "طريقة التثبيت", en: "How to install" },
  "pwa.iosGuideTitle": {
    ar: "أضِف رفوف إلى شاشتك الرئيسية",
    en: "Add rofoof to your Home Screen",
  },
  "pwa.iosStep1": {
    ar: "اضغط زر المشاركة ⬆︎ في شريط المتصفح بالأسفل",
    en: "Tap the Share button ⬆︎ in the browser bar below",
  },
  "pwa.iosStep2": {
    ar: "مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية»",
    en: "Scroll down and choose “Add to Home Screen”",
  },
  "pwa.iosStep3": {
    ar: "اضغط «إضافة» في الأعلى — وانتهيت!",
    en: "Tap “Add” at the top — and you're done!",
  },
  "pwa.gotIt": { ar: "فهمت", en: "Got it" },

  "orders.cancel": { ar: "إلغاء الطلب", en: "Cancel order" },
  "orders.cancelTitle": { ar: "إلغاء الطلب؟", en: "Cancel this order?" },
  "orders.cancelHint": {
    ar: "لا يمكن التراجع بعد الإلغاء، وسيُحذف الطلب نهائياً. يمكنك الإلغاء فقط قبل قبول الطلب.",
    en: "This can't be undone — the order will be permanently removed. You can only cancel before it's accepted.",
  },
  "orders.cancelYes": { ar: "نعم، ألغِ الطلب", en: "Yes, cancel it" },
  "orders.cancelNo": { ar: "تراجع", en: "Keep order" },
  "orders.cancelling": { ar: "جارٍ الإلغاء…", en: "Cancelling…" },
  "orders.cancelError": {
    ar: "تعذّر إلغاء الطلب، حاول مرة أخرى",
    en: "Couldn't cancel the order, try again",
  },

  // Favorites page
  "fav.title": { ar: "المفضلة", en: "Favorites" },
  "fav.subtitle": {
    ar: "المنتجات التي أعجبتك محفوظة هنا",
    en: "Products you liked are saved here",
  },
  "fav.empty": {
    ar: "قائمة المفضلة فارغة",
    en: "Your favorites list is empty",
  },
  "fav.emptyHint": {
    ar: "اضغط على ♥ في أي منتج لإضافته هنا",
    en: "Tap ♥ on any product to save it here",
  },
  "fav.count": { ar: "منتج مفضّل", en: "saved products" },

  // Footer
  "footer.tagline": {
    ar: "ستكرات وميداليات وبوسترات صناعة عراقية ♥",
    en: "Iraqi-made stickers, medals & posters ♥",
  },
  "footer.shop": { ar: "تسوّق", en: "Shop" },
  "footer.help": { ar: "المساعدة", en: "Help" },
  "footer.contact": { ar: "تواصل معنا", en: "Contact" },
  "footer.delivery": {
    ar: "ادارة سريعة لطلباتك",
    en: "Fast management of your orders",
  },
  "footer.location": {
    ar: "توصيل لكل المحافظات",
    en: "Delivery to all provinces",
  },
  "footer.rights": {
    ar: "جميع الحقوق محفوظة",
    en: "All rights reserved",
  },
  "footer.policies": { ar: "السياسات", en: "Policies" },
  "footer.returns": { ar: "الإرجاع والاستبدال", en: "Returns" },
  "footer.shipping": { ar: "الشحن والتوصيل", en: "Shipping" },

  // Nav (admin)
  "nav.dashboard": { ar: "لوحة التحكم", en: "Dashboard" },

  // Auth
  "auth.login": { ar: "تسجيل الدخول", en: "Sign in" },
  "auth.logout": { ar: "تسجيل الخروج", en: "Sign out" },
  "auth.account": { ar: "حسابي", en: "Account" },
  "auth.email": { ar: "البريد الإلكتروني", en: "Email" },
  "auth.password": { ar: "كلمة المرور", en: "Password" },
  "auth.signinTitle": { ar: "أهلاً بعودتك", en: "Welcome back" },
  "auth.signinSub": {
    ar: "سجّل الدخول للمتابعة إلى رفوف",
    en: "Sign in to continue to rofoof",
  },
  "auth.noAccess": { ar: "هذه الصفحة للمدراء فقط", en: "Admins only" },
  "auth.noAccessHint": {
    ar: "سجّل الدخول بحساب مدير للوصول إلى لوحة التحكم",
    en: "Sign in with an admin account to access the dashboard",
  },
  "auth.signedInAs": { ar: "مسجّل الدخول", en: "Signed in" },
  "auth.role.admin": { ar: "مدير", en: "Admin" },
  "auth.role.customer": { ar: "عميل", en: "Customer" },
  "auth.signup": { ar: "إنشاء حساب", en: "Create account" },
  "auth.signupTitle": { ar: "أنشئ حسابك", en: "Create your account" },
  "auth.signupSub": {
    ar: "انضم إلى رفوف لتتبّع طلباتك ومفضّلتك",
    en: "Join rofoof to track orders and favorites",
  },
  "auth.name": { ar: "الاسم الكامل", en: "Full name" },
  "auth.noAccount": { ar: "ليس لديك حساب؟", en: "No account?" },
  "auth.haveAccount": {
    ar: "لديك حساب بالفعل؟",
    en: "Already have an account?",
  },
  "auth.toSignup": { ar: "أنشئ حساباً", en: "Sign up" },
  "auth.toSignin": { ar: "سجّل الدخول", en: "Sign in" },
  "auth.confirmEmail": {
    ar: "تحقّق من بريدك لتأكيد الحساب ثم سجّل الدخول",
    en: "Check your email to confirm your account, then sign in",
  },
  "auth.invalidCreds": {
    ar: "بيانات الدخول غير صحيحة",
    en: "Invalid email or password",
  },
  "auth.genericError": {
    ar: "حدث خطأ، حاول مجدداً",
    en: "Something went wrong, try again",
  },
  "auth.google": { ar: "المتابعة عبر Google", en: "Continue with Google" },
  "auth.or": { ar: "أو", en: "or" },
  "auth.oauthError": {
    ar: "تعذّر تسجيل الدخول عبر Google",
    en: "Google sign-in failed",
  },
  "auth.forgot": { ar: "نسيت كلمة المرور؟", en: "Forgot password?" },
  "auth.accountExists": {
    ar: "هذا البريد مسجّل بالفعل — سجّل الدخول بدلاً من ذلك",
    en: "This email is already registered — sign in instead",
  },
  "auth.emailNotConfirmed": {
    ar: "لم يتم تأكيد بريدك بعد — تحقّق من صندوق الوارد لديك",
    en: "Your email isn't confirmed yet — check your inbox",
  },
  "auth.rateLimited": {
    ar: "محاولات كثيرة جداً، حاول مرة أخرى بعد قليل",
    en: "Too many attempts — please try again shortly",
  },
  "auth.weakPassword": {
    ar: "كلمة المرور ضعيفة جداً، اختر كلمة أقوى",
    en: "That password is too weak — choose a stronger one",
  },

  // Password reset
  "reset.requestTitle": {
    ar: "استعادة كلمة المرور",
    en: "Reset your password",
  },
  "reset.requestSub": {
    ar: "أدخل بريدك وسنرسل لك رابط استعادة كلمة المرور",
    en: "Enter your email and we'll send you a reset link",
  },
  "reset.sendLink": { ar: "إرسال الرابط", en: "Send reset link" },
  "reset.sending": { ar: "جارٍ الإرسال…", en: "Sending…" },
  "reset.sentTitle": { ar: "تحقّق من بريدك", en: "Check your email" },
  "reset.sentHint": {
    ar: "إذا كان البريد مسجّلاً لدينا فستصلك رسالة تتضمّن رابط الاستعادة خلال دقائق.",
    en: "If that email is registered, a reset link is on its way — check your inbox in a few minutes.",
  },
  "reset.backToLogin": { ar: "العودة لتسجيل الدخول", en: "Back to sign in" },
  "reset.newTitle": { ar: "كلمة مرور جديدة", en: "Set a new password" },
  "reset.newSub": {
    ar: "اختر كلمة مرور جديدة لحسابك",
    en: "Choose a new password for your account",
  },
  "reset.newPassword": { ar: "كلمة المرور الجديدة", en: "New password" },
  "reset.confirmPassword": { ar: "تأكيد كلمة المرور", en: "Confirm password" },
  "reset.update": { ar: "تحديث كلمة المرور", en: "Update password" },
  "reset.updating": { ar: "جارٍ التحديث…", en: "Updating…" },
  "reset.mismatch": {
    ar: "كلمتا المرور غير متطابقتين",
    en: "Passwords don't match",
  },
  "reset.successTitle": {
    ar: "تم تحديث كلمة المرور ✓",
    en: "Password updated ✓",
  },
  "reset.successHint": {
    ar: "يمكنك الآن استخدام كلمة المرور الجديدة لتسجيل الدخول.",
    en: "You can now sign in with your new password.",
  },
  "reset.verifying": {
    ar: "جارٍ التحقّق من الرابط…",
    en: "Verifying your link…",
  },
  "reset.invalidTitle": {
    ar: "الرابط غير صالح",
    en: "Invalid or expired link",
  },
  "reset.invalidHint": {
    ar: "انتهت صلاحية رابط الاستعادة أو تم استخدامه. اطلب رابطاً جديداً.",
    en: "This reset link has expired or was already used. Request a new one.",
  },
  "reset.requestNew": { ar: "اطلب رابطاً جديداً", en: "Request a new link" },
  "reset.goHome": { ar: "الذهاب للمتجر", en: "Go to the store" },

  // Profile
  "profile.title": { ar: "حسابي", en: "My account" },
  "profile.edit": { ar: "تعديل", en: "Edit" },
  "profile.save": { ar: "حفظ التغييرات", en: "Save changes" },
  "profile.saving": { ar: "جارٍ الحفظ…", en: "Saving…" },
  "profile.saved": { ar: "تم الحفظ ✓", en: "Saved ✓" },
  "profile.cancel": { ar: "إلغاء", en: "Cancel" },
  "profile.notSet": { ar: "غير محدد", en: "Not set" },
  "profile.myOrders": { ar: "طلباتي", en: "My orders" },
  "profile.myFavorites": { ar: "مفضّلتي", en: "My favorites" },
  "profile.memberBadge": { ar: "عضو رفوف", en: "rofoof member" },
  "profile.contactInfo": { ar: "معلومات التواصل", en: "Contact info" },

  // Dashboard
  "dash.title": { ar: "لوحة التاجر — رفوف", en: "Merchant dashboard — rofoof" },
  "dash.overview": { ar: "نظرة عامة", en: "Overview" },
  "dash.orders": { ar: "إدارة الطلبات", en: "Orders" },
  "dash.inventory": { ar: "إدارة المخزون", en: "Inventory" },
  "dash.featured": { ar: "المميّزة", en: "Featured" },
  "dash.customers": { ar: "العملاء", en: "Customers" },
  "dash.inStock": { ar: "متوفر", en: "In stock" },
  /* This tile is a ROLLING 30 DAYS, not a calendar month — it comes from
     dashboard_stats(), which counts profiles created since now() - 30 days.
     The bare label read as "this month" and was out by a factor of five (101
     against 21 at the time of writing), so the window is on the label now.
     For a figure you can actually scope, use the period panel above it. */
  "dash.totalClients": { ar: "إجمالي العملاء", en: "Total clients" },
  "dash.activeOrders": { ar: "طلبات نشطة", en: "Active orders" },
  "dash.revenue": { ar: "إجمالي الإيرادات", en: "Total revenue" },
  "dash.periodStats": { ar: "إحصائيات الفترة", en: "Period stats" },
  "dash.daily": { ar: "يومي", en: "Daily" },
  "dash.monthly": { ar: "شهري", en: "Monthly" },
  "dash.yearly": { ar: "سنوي", en: "Yearly" },
  "dash.weeklyRevenue": {
    ar: "الإيرادات الأسبوعية (د.ع)",
    en: "Weekly revenue (IQD)",
  },
  "dash.latestOrders": { ar: "آخر الطلبات", en: "Latest orders" },
  "dash.announcement": { ar: "شريط الإعلان", en: "Announcement bar" },
  "dash.updateAnnouncement": { ar: "تحديث الإعلان", en: "Update banner" },
  "dash.announcementPlaceholder": {
    ar: "اكتب نص الإعلان…",
    en: "Write the announcement…",
  },
  "dash.saved": { ar: "تم الحفظ ✓", en: "Saved ✓" },
  "dash.reset": { ar: "استعادة الافتراضي", en: "Reset" },
  "dash.addProduct": { ar: "إضافة منتج", en: "Add product" },
  "dash.product": { ar: "المنتج", en: "Product" },
  "dash.active": { ar: "مفعّل", en: "Active" },
  "dash.inactive": { ar: "موقوف", en: "Hidden" },
  "dash.featuredToggle": { ar: "منتج مميّز", en: "Featured product" },
  "dash.featuredToggleHint": {
    ar: "يظهر في قسم «المختارات» على الصفحة الرئيسية",
    en: "Shows in the “Featured picks” section on the home page",
  },
  "dash.featuredTitle": {
    ar: "اسم قسم المختارات",
    en: "Showcase section name",
  },
  "dash.featuredTitleHint": {
    ar: "العنوان الظاهر فوق المنتجات المميّزة في الصفحة الرئيسية",
    en: "The heading shown above the featured products on the home page",
  },
  "dash.featuredTitleAr": { ar: "الاسم بالعربية", en: "Name in Arabic" },
  "dash.featuredTitleEn": { ar: "الاسم بالإنجليزية", en: "Name in English" },
  "dash.featuredRename": { ar: "تعديل اسم القسم", en: "Rename section" },
  "dash.featuredList": { ar: "المنتجات المميّزة", en: "Featured products" },
  "dash.featuredRemove": { ar: "إزالة", en: "Remove" },
  "dash.featuredEmpty": {
    ar: "لا توجد منتجات مميّزة بعد",
    en: "No featured products yet",
  },
  "dash.featuredEmptyHint": {
    ar: "اضغط نجمة ⭐ على أي منتج، أو فعّل «منتج مميّز» في نافذة تعديل المنتج.",
    en: "Tap the ⭐ on any product, or turn on “Featured product” in the product editor.",
  },
  "dash.cancelOrder": { ar: "إلغاء / حذف الطلب", en: "Cancel / delete order" },
  "dash.cancelOrderHint": {
    ar: "يمكنك إلغاء الطلب في أي مرحلة — سيُحذف نهائياً ويصل إشعار للبوت.",
    en: "You can cancel at any stage — the order is permanently removed and the bot is notified.",
  },
  "dash.featuredGroups": { ar: "أقسام المختارات", en: "Showcase sections" },
  "dash.featuredGroupsHint": {
    ar: "كل قسم يظهر كصف مستقل في الصفحة الرئيسية بين «الأكثر طلباً» و«وصل حديثاً».",
    en: "Each section is its own row on the home page, between “Most ordered” and “Just landed”.",
  },
  "dash.newGroup": { ar: "قسم جديد", en: "New section" },
  "dash.createGroup": { ar: "إنشاء القسم", en: "Create section" },
  "dash.deleteGroup": { ar: "حذف القسم", en: "Delete section" },
  "dash.moveUp": { ar: "تحريك للأعلى", en: "Move up" },
  "dash.moveDown": { ar: "تحريك للأسفل", en: "Move down" },
  "dash.groupProducts": { ar: "منتجات القسم", en: "Section products" },
  "dash.noGroups": { ar: "لا توجد أقسام بعد", en: "No sections yet" },
  "dash.noGroupsHint": {
    ar: "أنشئ قسماً أولاً، ثم أضِف إليه المنتجات بنجمة ⭐ على أي بطاقة أو من هنا.",
    en: "Create a section first, then fill it from the ⭐ on any product card or right here.",
  },
  "dash.linkLabel": { ar: "زر «عرض الكل»", en: "“View all” button" },
  "dash.linkHint": {
    ar: "اختر الفلتر الذي ينتقل إليه الزبون في المتجر. اتركه فارغاً لإخفاء الزر.",
    en: "Pick the store filter the button opens. Leave empty to hide the button.",
  },
  "dash.linkNone": { ar: "بدون زر", en: "No button" },
  "dash.linkPickHint": {
    ar: "اختر واحداً أو أكثر — سيعرض المتجر نتائجها كلها معاً.",
    en: "Pick one or more — the store shows all of them together.",
  },
  "dash.linkPickedHint": {
    ar: "اضغط على أي خيار لإضافته أو إزالته.",
    en: "Tap any option to add or remove it.",
  },
  "dash.featuredTargetGroup": { ar: "إلى القسم", en: "Into section" },
  "dash.featuredBulk": {
    ar: "إضافة مجموعة دفعة واحدة",
    en: "Add a whole group at once",
  },
  "dash.featuredBulkHint": {
    ar: "اختر فئة أو تصنيفاً فرعياً أو مجموعة لإضافة كل منتجاتها إلى المختارات.",
    en: "Pick a category, subfilter, or fandom to feature all of its products.",
  },
  "dash.featuredBy": { ar: "حسب", en: "By" },
  "dash.byCategory": { ar: "الفئة", en: "Category" },
  "dash.bySubcategory": { ar: "التصنيف الفرعي", en: "Subfilter" },
  "dash.byFandom": { ar: "المجموعة", en: "Fandom" },
  "dash.featuredPick": { ar: "الاختيار", en: "Selection" },
  "dash.featuredPickValue": { ar: "اختر…", en: "Choose…" },
  "dash.featuredAddAll": { ar: "إضافة الكل", en: "Add all" },
  "dash.featuredAllIn": {
    ar: "كل منتجات هذا الاختيار مُضافة مسبقاً.",
    en: "Every product in this selection is already featured.",
  },
  "dash.featuredAdded": { ar: "أُضيفت إلى المختارات", en: "added to featured" },
  "dash.loadingMore": { ar: "جارٍ التحميل…", en: "Loading more…" },
  "dash.allLoaded": { ar: "تم عرض كل العناصر", en: "All items loaded" },
  "dash.call": { ar: "اتصال", en: "Call" },
  "dash.customerUnnamed": { ar: "بلا اسم", en: "No name" },
  "dash.customerNoOrders": { ar: "لا طلبات بعد", en: "No orders yet" },
  "dash.clients.search": { ar: "ابحث بالاسم أو الرقم", en: "Search by name or number" },
  "dash.clients.none": { ar: "لا يوجد عميل بهذا الاسم أو الرقم.", en: "No client with that name or number." },
  "dash.clients.orders": { ar: "{n} طلب", en: "{n} orders" },
  "dash.clients.phone": { ar: "الهاتف", en: "Phone" },
  "dash.clients.phone2": { ar: "رقم ثانٍ", en: "Second number" },
  "dash.clients.address": { ar: "آخر عنوان توصيل", en: "Last delivery address" },
  "dash.clients.joined": { ar: "انضم في", en: "Joined" },
  "dash.clients.lastOrder": { ar: "آخر طلب", en: "Last order" },
  "dash.clients.spent": { ar: "مجموع ما دفع", en: "Total spent" },
  "dash.clients.average": { ar: "معدل الطلب", en: "Average order" },
  "dash.clients.custom": { ar: "طلبات بتصميمه", en: "Orders with their own designs" },
  "dash.clients.recent": { ar: "آخر الطلبات", en: "Latest orders" },
  "dash.clients.whatsapp": { ar: "واتساب", en: "WhatsApp" },
  "dash.clients.details": { ar: "تفاصيل", en: "Details" },
  "dash.report.tab": { ar: "التقرير", en: "Report" },
  "dash.report.title": { ar: "تقرير الزوار والمبيعات", en: "Visitors and sales report" },
  "dash.report.hint": {
    ar: "كل من فتح الموقع، سجّل حساباً أو لم يسجّل، وما بيع في الفترة نفسها.",
    en: "Everyone who opened the site, signed in or not, and what was sold in the same period.",
  },
  "dash.report.since": {
    ar: "يُعدّ كل الزوار منذ {day}، فأرقام الزيارات تبدأ من ذلك اليوم. الطلبات والمبيعات من الفترة كلها.",
    en: "Every visitor has been counted since {day}, so the visit numbers start on that day. Orders and sales cover the whole period.",
  },
  "dash.report.notCounted": {
    ar: "قبل {day} لم يكن كل الزوار يُعدّون، لذلك تظهر هنا الطلبات والمبيعات فقط.",
    en: "Before {day} not every visitor was counted, so only orders and sales are shown here.",
  },
  "dash.report.period": { ar: "الفترة", en: "Period" },
  "dash.report.today": { ar: "اليوم", en: "Today" },
  "dash.report.yesterday": { ar: "أمس", en: "Yesterday" },
  "dash.report.week": { ar: "أسبوع", en: "Week" },
  "dash.report.month": { ar: "شهر", en: "Month" },
  "dash.report.quarter": { ar: "3 أشهر", en: "3 months" },
  "dash.report.all": { ar: "الكل", en: "All" },
  "dash.report.from": { ar: "من", en: "From" },
  "dash.report.to": { ar: "إلى", en: "To" },
  "dash.report.visitorUnit": { ar: "زائر", en: "visitors" },
  "dash.report.orderUnit": { ar: "طلب", en: "orders" },
  "dash.report.noPrevious": { ar: "لا فترة سابقة للمقارنة", en: "Nothing earlier to compare" },
  "dash.report.vsPrevious": { ar: "عن الفترة السابقة", en: "vs the period before" },
  "dash.report.pagesOpened": { ar: "الصفحات المفتوحة", en: "Pages opened" },
  "dash.report.pagesEach": { ar: "صفحات لكل زائر", en: "Pages per visitor" },
  "dash.report.pagesEachHint": { ar: "كم صفحة يفتح الزائر الواحد", en: "how many one visitor opens" },
  "dash.report.rate": { ar: "نسبة الشراء", en: "Order rate" },
  "dash.report.rateHint": { ar: "طلبات مقابل كل 100 زائر", en: "orders per 100 visitors" },
  "dash.report.orders": { ar: "الطلبات", en: "Orders" },
  "dash.report.sales": { ar: "المبيعات", en: "Sales" },
  "dash.report.average": { ar: "معدل الطلب", en: "Average order" },
  "dash.report.averageHint": { ar: "بعد الخصم وبدون التوصيل", en: "after discounts, without delivery" },
  "dash.report.pieces": { ar: "القطع المباعة", en: "Pieces sold" },
  "dash.report.piecesHint": { ar: "{n} قطعة في الطلب الواحد", en: "{n} in each order" },
  "dash.report.delivery": { ar: "أجور التوصيل", en: "Delivery fees" },
  "dash.report.discount": { ar: "الخصومات", en: "Discounts given" },
  "dash.report.customOrders": { ar: "طلبات بتصميم العميل", en: "Orders with own designs" },
  "dash.report.measure": { ar: "ما الذي تعرضه الرسوم", en: "What the charts show" },
  "dash.report.overHours": { ar: "ساعة بساعة", en: "hour by hour" },
  "dash.report.overDays": { ar: "يوماً بيوم", en: "day by day" },
  "dash.report.overWeeks": { ar: "أسبوعاً بأسبوع", en: "week by week" },
  "dash.report.overMonths": { ar: "شهراً بشهر", en: "month by month" },
  "dash.report.unfinished": {
    ar: "آخر نقطة لم تكتمل بعد: اليوم ما زال مستمراً.",
    en: "The last point isn't complete yet: today is still going.",
  },
  "dash.report.byHour": { ar: "حسب ساعات اليوم", en: "By hour of the day" },
  "dash.report.busiest": {
    ar: "أكثر وقت ازدحاماً بين {from} و{to} بتوقيت بغداد",
    en: "Busiest between {from} and {to}, Baghdad time",
  },
  "dash.report.byWeekday": { ar: "حسب أيام الأسبوع", en: "By day of the week" },
  "dash.report.byWeekdayHint": { ar: "معدل اليوم الواحد في هذه الفترة.", en: "An average day of each in this period." },
  "dash.report.weekdays": {
    ar: "الأحد,الاثنين,الثلاثاء,الأربعاء,الخميس,الجمعة,السبت",
    en: "Sun,Mon,Tue,Wed,Thu,Fri,Sat",
  },
  "dash.report.newOrBack": { ar: "الزوار: جدد أم عائدون", en: "Visitors: new or returning" },
  "dash.report.newOrBackHint": {
    ar: "الجديد هو من لم يزر الموقع قبل هذه الفترة.",
    en: "New means never seen before this period.",
  },
  "dash.report.new": { ar: "زوار جدد", en: "New visitors" },
  "dash.report.back": { ar: "زوار عائدون", en: "Returning visitors" },
  "dash.report.buyers": { ar: "المشترون: {n}", en: "Buyers: {n}" },
  "dash.report.buyersHint": {
    ar: "نعرف المشتري من رقم هاتفه، بحساب أو بدون حساب.",
    en: "A buyer is known by their phone number, with an account or without.",
  },
  "dash.report.firstOrder": { ar: "أول طلب لهم", en: "Their first order" },
  "dash.report.orderedBefore": { ar: "طلبوا من قبل", en: "Had ordered before" },
  "dash.report.products": { ar: "أكثر المنتجات مبيعاً", en: "Best sellers" },
  "dash.report.productsHint": { ar: "عدد القطع، ومعه مبلغها.", en: "Pieces sold, and what they came to." },
  "dash.report.provinces": { ar: "الطلبات حسب المحافظة", en: "Orders by province" },
  "dash.report.provincesHint": { ar: "عدد الطلبات، ومعه مبلغها.", en: "Number of orders, and what they came to." },
  "dash.report.noProvince": { ar: "بدون محافظة", en: "No province" },
  "dash.report.pages": { ar: "أكثر الصفحات زيارة", en: "Most visited pages" },
  "dash.report.pagesHint": { ar: "عدد الزوار لكل صفحة.", en: "Visitors to each page." },
  "dash.report.opened": { ar: "فُتحت {n} مرة", en: "opened {n} times" },
  "dash.report.sources": { ar: "من أين جاء الزوار", en: "Where visitors came from" },
  "dash.report.sourcesHint": {
    ar: "التطبيق أو الموقع الذي فتحوا منه المتجر.",
    en: "The app or site they opened the shop from.",
  },
  "dash.report.sourcesNone": {
    ar: "تظهر هنا التطبيقات والمواقع التي يفتح الزوار المتجر منها، مع أول زيارة جديدة.",
    en: "The apps and sites people open the shop from show here, starting with the next visit.",
  },
  "dash.report.src.instagram": { ar: "إنستغرام", en: "Instagram" },
  "dash.report.src.facebook": { ar: "فيسبوك", en: "Facebook" },
  "dash.report.src.tiktok": { ar: "تيك توك", en: "TikTok" },
  "dash.report.src.telegram": { ar: "تلغرام", en: "Telegram" },
  "dash.report.src.whatsapp": { ar: "واتساب", en: "WhatsApp" },
  "dash.report.src.snapchat": { ar: "سناب شات", en: "Snapchat" },
  "dash.report.src.youtube": { ar: "يوتيوب", en: "YouTube" },
  "dash.report.src.google": { ar: "بحث غوغل", en: "Google search" },
  "dash.report.src.app": { ar: "أيقونة المتجر على الهاتف", en: "The shop's icon on their phone" },
  "dash.report.src.direct": { ar: "رابط مباشر", en: "Straight to the address" },
  "dash.report.devices": { ar: "بأي جهاز", en: "On what device" },
  "dash.report.dev.android": { ar: "هاتف أندرويد", en: "Android phone" },
  "dash.report.dev.iphone": { ar: "آيفون أو آيباد", en: "iPhone or iPad" },
  "dash.report.dev.computer": { ar: "كمبيوتر", en: "Computer" },
  "dash.report.more": { ar: "عرض الباقي ({n})", en: "Show the rest ({n})" },
  "dash.report.table": { ar: "الأرقام في جدول", en: "The numbers as a table" },
  "dash.report.when": { ar: "الوقت", en: "When" },
  "dash.report.empty": { ar: "لا زيارات ولا طلبات في هذه الفترة.", en: "No visits or orders in this period." },
  "dash.report.missing": {
    ar: "لتشغيل التقرير شغّل الملف docs/00-RUN-THIS.sql في محرر SQL في Supabase مرة واحدة.",
    en: "To turn the report on, run docs/00-RUN-THIS.sql once in Supabase's SQL editor.",
  },
  "dash.report.failed": { ar: "لم يُحمّل التقرير. تأكد من الاتصال وحاول مرة أخرى.", en: "The report didn't load. Check the connection and try again." },
  "dash.report.clients": { ar: "العملاء المسجّلون", en: "Registered clients" },
  "dash.report.clientsTotal": { ar: "كل العملاء", en: "All clients" },
  "dash.report.clientsNew": { ar: "انضموا في هذه الفترة", en: "Joined in this period" },
  "dash.report.clientsBuyers": { ar: "طلبوا مرة على الأقل", en: "Ordered at least once" },
  "dash.report.clientsRepeat": { ar: "عادوا وطلبوا ثانية", en: "Came back to order again" },
  "dash.ordersCount": { ar: "طلب", en: "orders" },
  "dash.acceptOrder": { ar: "قبول", en: "Accept" },
  "dash.rejectOrder": { ar: "رفض", en: "Reject" },
  "dash.advance": { ar: "نقل للمرحلة التالية", en: "Advance" },
  "dash.empty": { ar: "لا عناصر", en: "No items" },

  // Detailed stats
  "dash.totalOrders": { ar: "إجمالي الطلبات", en: "Total orders" },
  "dash.deliveredOrders": { ar: "طلبات مسلّمة", en: "Delivered" },
  "dash.avgOrder": { ar: "متوسط قيمة الطلب", en: "Avg. order value" },
  "dash.revenue30d": { ar: "إيرادات آخر 30 يوماً", en: "Revenue (30 days)" },
  "dash.totalCustomers": { ar: "إجمالي العملاء", en: "Total customers" },
  "dash.lowStock": { ar: "مخزون منخفض", en: "Low stock" },
  "dash.outOfStock": { ar: "نفد المخزون", en: "Out of stock" },
  // Shown when a stock filter matches nothing. "No items" read as a failure to
  // load; nothing being empty is the good outcome and should say so.
  "dash.noneOut": { ar: "لا يوجد أي صنف نفد مخزونه 🎉", en: "Nothing is out of stock 🎉" },
  "dash.noneLow": { ar: "لا يوجد أي صنف قارب على النفاد 🎉", en: "Nothing is running low 🎉" },
  // Tooltip on the stock chips. The chip counts SHELF UNITS, so it matches the
  // overview tile exactly; the list under it is the products those units live
  // in, which is a smaller number. Saying both out loud stops that reading as a
  // contradiction.
  "dash.inProducts": { ar: "ضمن", en: "across" },
  "dash.productsLabel": { ar: "منتج", en: "products" },
  // Counted per SHELF UNIT — a package's individual designs, or a plain
  // product — not per product. One design running out inside a package of
  // twenty is exactly the case an admin needs to see, and a per-product count
  // hid it behind the nineteen that were fine.
  "dash.unitsOut": { ar: "أصناف نفدت", en: "Items out of stock" },
  "dash.unitsLow": { ar: "أصناف قاربت على النفاد", en: "Items running low" },
  /** inventory row chip: "{n} designs of this package are at zero" */
  "dash.designsOut": { ar: "نفدت", en: "out" },
  /** inventory row chip: "{n} designs of this package are running low" */
  "dash.designsLow": { ar: "منخفض", en: "low" },
  "dash.designsOutTitle": {
    ar: "تصاميم في هذه الحزمة نفد مخزونها",
    en: "Designs in this package that are out of stock",
  },
  "dash.designsLowTitle": {
    ar: "تصاميم في هذه الحزمة قارب مخزونها على النفاد",
    en: "Designs in this package that are running low",
  },
  "dash.onDiscount": { ar: "منتجات مخفّضة", en: "On discount" },
  "dash.topProducts": { ar: "الأكثر مبيعاً", en: "Top sellers" },
  "dash.sold": { ar: "مباع", en: "sold" },

  // Waterproof master switches (top of the inventory page)
  "dash.waterproofSwitches": { ar: "خدمة المقاوم للماء", en: "Waterproof add-on" },
  "dash.waterproofSwitchesHint": {
    ar: "إيقاف أي منهما يخفي خيار المقاوم للماء عن الزبون — إعدادات كل منتج تبقى كما هي وترجع عند التفعيل.",
    en: "Switching either off hides the waterproof option from shoppers. Each product keeps its own setting and gets it back when you switch it on.",
  },
  "dash.waterproofProducts": { ar: "منتجات المتجر", en: "Store products" },
  "dash.waterproofCustom": { ar: "الطلبات المخصصة", en: "Custom requests" },
  "dash.waterproofMigration": {
    ar: "شغّل docs/waterproof-switches.sql في Supabase أولاً لتفعيل هذين المفتاحين.",
    en: "Run docs/waterproof-switches.sql in Supabase first to enable these two switches.",
  },

  // Restock queue (dashboard)
  "dash.restock": { ar: "إعادة التخزين", en: "Restock" },
  "restock.subtitle": {
    ar: "المنتجات التي بيعت منذ آخر مرة أعدت تعبئتها",
    en: "Products that have sold since you last restocked them",
  },
  "restock.searchPlaceholder": { ar: "ابحث عن منتج…", en: "Search a product…" },
  "restock.sortLabel": { ar: "الترتيب", en: "Sort" },
  "restock.sortDemand": { ar: "الأكثر طلباً للتعبئة", en: "Most needed" },
  "restock.sortDateNew": { ar: "الأحدث إضافة", en: "Newest added" },
  "restock.sortDateOld": { ar: "الأقدم إضافة", en: "Oldest added" },
  "restock.sortOrdersDesc": { ar: "الأكثر طلبات", en: "Most orders" },
  "restock.sortOrdersAsc": { ar: "الأقل طلبات", en: "Fewest orders" },
  "restock.categoryFilter": { ar: "الفئة", en: "Category" },
  "restock.soldSince": { ar: "بيع منذ آخر تعبئة", en: "Sold since restock" },
  "restock.addToStock": { ar: "أضف للمخزون", en: "Add to stock" },
  "restock.customAmount": { ar: "كمية مخصصة", en: "Custom amount" },
  "restock.confirmRestock": { ar: "تأكيد الإضافة", en: "Confirm" },
  // Discard vs. stop tracking: both take the row off the list, and the labels
  // have to carry the whole difference, because the buttons sit side by side.
  // "تجاهل" is the temporary one, "إيقاف التتبع" the permanent one.
  "restock.discard": { ar: "تجاهل", en: "Discard" },
  "restock.discardHint": {
    ar: "اتركه كما هو وأزله من القائمة — سيعود عند أول عملية بيع جديدة",
    en: "Leave the shelf as it is and drop it from the list — it returns on the next sale",
  },
  "restock.discardedOn": { ar: "تجاهلته في", en: "Discarded on" },
  "restock.trackingSince": { ar: "التتبع يبدأ من", en: "Counting from" },
  "restock.actionFailed": { ar: "تعذّر تنفيذ العملية", en: "That didn't go through" },
  "restock.blacklist": { ar: "إيقاف التتبع", en: "Stop tracking" },
  "restock.blacklistConfirm": {
    ar: "سيتوقف هذا المنتج عن الظهور في قائمة إعادة التخزين حتى تُعيد تفعيله.",
    en: "This item will stop appearing in the restock queue until you re-enable it.",
  },
  "restock.unblacklist": { ar: "إعادة التتبع", en: "Track again" },
  "restock.blacklistedSection": { ar: "متوقّفة عن التتبع", en: "Not tracked" },
  "restock.blacklistedEmpty": { ar: "لا عناصر متوقفة عن التتبع", en: "Nothing muted" },
  "restock.lifetimeSold": { ar: "إجمالي المبيعات", en: "Lifetime sold" },
  "restock.lastRestocked": { ar: "آخر تعبئة", en: "Last restocked" },
  "restock.neverRestocked": { ar: "لم تُعبَّأ من قبل", en: "Never restocked" },
  "restock.recentOrders": { ar: "أحدث الطلبات", en: "Recent orders" },
  // `dash.kind` is also "نوع المنتج", which put that exact title on two
  // different boxes side by side. This one names the box that asks HOW a
  // product is sold, so the two read as the different questions they are.
  "restock.kindFilter": { ar: "شكل البيع", en: "Sold as" },
  "restock.loadFailed": { ar: "تعذّر تحميل القائمة", en: "Couldn't load the list" },
  "restock.needsMigration": {
    ar: "شغّل docs/restock-queue.sql في Supabase أولاً.",
    en: "Run docs/restock-queue.sql in Supabase first.",
  },
  "restock.soldUnits": { ar: "مباع", en: "sold" },
  "restock.emptyQueue": { ar: "لا شيء يحتاج تعبئة الآن 🎉", en: "Nothing needs restocking 🎉" },
  "restock.emptyQueueHint": {
    ar: "أي منتج يُباع سيظهر هنا تلقائياً.",
    en: "Anything that sells will show up here automatically.",
  },
  // Shown in place of the hint above when the queue is empty ONLY because the
  // sales landed on rows the admin had muted — otherwise the 🎉 above it is a
  // claim about the shop that isn't true.
  "restock.emptyButMuted": {
    ar: "لكن هناك عناصر متوقّفة عن التتبع بيعت منذ آخر تعبئة — افتح القائمة بالأسفل.",
    en: "But untracked items have sold since their last restock — open the list below.",
  },
  "restock.viewDetails": { ar: "عرض التفاصيل", en: "View details" },

  // Product editor modal
  "dash.newProduct": { ar: "منتج جديد", en: "New product" },
  "dash.editProduct": { ar: "تعديل المنتج", en: "Edit product" },
  "dash.image": { ar: "صور المنتج (اختياري)", en: "Product images (optional)" },
  "dash.uploadImage": { ar: "اختر صورة", en: "Choose image" },
  "dash.cover": { ar: "الغلاف", en: "Cover" },
  /* The thumbnail is the admin's choice, not images[0] — see cardImageOf(). */
  "dash.makeCover": {
    ar: "اجعلها صورة الغلاف",
    en: "Make this the cover",
  },

  /* A picture for the product CARD alone — never in the gallery or lightbox. */
  "dash.cardImage": { ar: "صورة الكارت", en: "Card image" },
  "dash.cardImageAdd": { ar: "أضف", en: "Add" },
  "dash.cardImageReplace": { ar: "استبدل صورة الكارت", en: "Replace the card image" },
  "dash.cardImageRemove": { ar: "حذف صورة الكارت", en: "Remove the card image" },
  "dash.cardImageSet": {
    ar: "تظهر في كارت المنتج فقط — لا تُعرض ضمن صور المنتج ولا عند التكبير، وتسبق الصورة المختارة بالنجمة.",
    en: "Shown on the product card only — never in the gallery or the lightbox, and it beats the starred photo.",
  },
  "dash.cardImageEmpty": {
    ar: "اختياري. بدونها يظهر في الكارت الصورة المختارة بالنجمة، أو أول صورة.",
    en: "Optional. Without it the card shows the starred photo, or the first one.",
  },

  /* Print masters: the file a design is PRODUCED from, paired with the photo
     that sells it. Two pictures of one design, uploaded and removed together. */
  "dash.printPairHint": {
    ar: "تحت كل صورة ضع ملف الطباعة المقابل لها — الصورة للزبون، والملف للتنفيذ على الستكر أو البروش أو البوستر.",
    en: "Under each photo, add the print file it is produced from — the photo is for the customer, the file is what you print on the sticker, brooch or poster.",
  },
  "dash.printShort": { ar: "طباعة", en: "Print" },
  "dash.printAdd": { ar: "أضف ملف الطباعة", en: "Add the print file" },
  "dash.printReplace": { ar: "استبدل ملف الطباعة", en: "Replace the print file" },
  "dash.printRemove": { ar: "حذف ملف الطباعة", en: "Remove the print file" },
  "dash.printFiles": { ar: "ملفات الطباعة", en: "Print files" },
  "dash.printDownloadAll": { ar: "تحميل ملفات الطباعة", en: "Download print files" },
  /* The count includes files picked but not yet uploaded; the ZIP cannot. */
  "dash.printPendingUpload": {
    ar: "الملفات المضافة الآن تُرفع عند الحفظ، ولا تدخل في التحميل قبله.",
    en: "Files added just now upload when you save, and aren't in the download until then.",
  },
  /* The column arrives with a migration that may not have been run. The product
     still saved — only the print files had nowhere to go. */
  "dash.printMigration": {
    ar: "تم حفظ المنتج، لكن عمود ملفات الطباعة غير موجود في قاعدة البيانات بعد — لم تُربط ملفات الطباعة. شغّل docs/product-print-images.sql في Supabase ثم احفظ مرة أخرى.",
    en: "The product saved, but the print-files column isn't in the database yet, so the print files were not attached. Run docs/product-print-images.sql in Supabase, then save again.",
  },
  "dash.fieldDiscount": { ar: "الخصم %", en: "Discount %" },
  "dash.fieldStock": { ar: "المخزون", en: "Stock" },
  "dash.fieldDescAr": { ar: "الوصف (عربي)", en: "Description (Arabic)" },
  "dash.fieldDescEn": { ar: "الوصف (إنجليزي)", en: "Description (English)" },
  "dash.fieldCategories": { ar: "الفئات", en: "Categories" },
  "dash.categoriesHint": {
    ar: "اختر فئة واحدة على الأقل",
    en: "Pick at least one category",
  },
  "dash.newCategory": { ar: "فئة جديدة", en: "New category" },
  "dash.catNameAr": { ar: "الاسم بالعربي", en: "Arabic name" },
  "dash.catNameEn": { ar: "الاسم بالإنجليزي", en: "English name" },
  "dash.addCategory": { ar: "إضافة الفئة", en: "Add category" },
  "dash.fieldFandoms": { ar: "الاهتمامات (اختياري)", en: "Fandoms (optional)" },
  "dash.newFandom": { ar: "اهتمام جديد", en: "New fandom" },
  "dash.addFandom": { ar: "إضافة", en: "Add" },
  "dash.waterproofOption": { ar: "مقاوم للماء", en: "Waterproof" },
  "dash.waterproofHint": {
    ar: "متاح للستكرات والبوسترات فقط",
    en: "Available for stickers & posters only",
  },
  "dash.deleteProduct": { ar: "حذف المنتج", en: "Delete product" },
  "dash.confirmDelete": { ar: "تأكيد الحذف؟", en: "Confirm delete?" },
  "dash.saveChanges": { ar: "حفظ التعديلات", en: "Save changes" },
  "dash.kind": { ar: "نوع المنتج", en: "Product type" },
  "dash.kind.standard": { ar: "منتج عادي", en: "Standard" },
  "dash.kind.package": {
    ar: "باكج (قطع متعددة)",
    en: "Package (multiple items)",
  },
  "dash.kind.tiered": { ar: "سعر حسب الكمية", en: "Volume pricing" },
  "dash.packageHint": {
    ar: "كل صورة قطعة مستقلة — حدّد سعرها أو اتركه فارغاً ليرث سعر المنتج",
    en: "Each image is a distinct item — set its price or leave empty to inherit",
  },
  "dash.itemPrice": { ar: "السعر", en: "Price" },
  "dash.bulkPrice": {
    ar: "سعر موحّد لكل الصور",
    en: "One price for all images",
  },
  "dash.itemStock": { ar: "المخزون", en: "Stock" },
  "dash.bulkStock": {
    ar: "مخزون موحّد لكل الصور",
    en: "One stock count for all images",
  },
  "dash.applyToAll": { ar: "طبّق على الكل", en: "Apply to all" },
  "dash.fixedAmount": { ar: "مبلغ", en: "Amount" },
  "currency.iqd": { ar: "د.ع", en: "IQD" },
  "dash.discountHint": {
    ar: "اختر نسبة مئوية أو مبلغ ثابت — يُطبَّق الأفضل للزبون",
    en: "Pick a percentage or a flat amount — the better one for the customer wins",
  },
  "auth.lockedOut": {
    ar: "محاولات كثيرة فاشلة — الحساب مقفل مؤقتاً",
    en: "Too many failed attempts — this account is temporarily locked",
  },
  "auth.minutes": { ar: "دقيقة", en: "minutes" },
  "auth.badEmail": {
    ar: "صيغة الإيميل غير صحيحة",
    en: "That email doesn't look valid",
  },
  "auth.badName": { ar: "الاسم قصير جداً", en: "Please enter your full name" },
  "auth.badPhone": {
    ar: "صيغة رقم الهاتف غير صحيحة",
    en: "That phone number doesn't look valid",
  },
  "dash.acceptOutOfStock": {
    ar: "تعذّر قبول الطلب: المخزون المتبقي لا يكفي لأحد المنتجات. حدّث المخزون ثم أعد المحاولة.",
    en: "Couldn't accept the order — there isn't enough stock left for one of its products. Update the stock and try again.",
  },
  "dash.deliveryFees": { ar: "أجور التوصيل", en: "Delivery fees" },
  "dash.deliveryNotice": {
    ar: "إظهار شريط التوصيل في الرئيسية",
    en: "Show the delivery bar on the home page",
  },
  "dash.deliveryNoticeHint": {
    ar: "يظهر تحت القسم الرئيسي مباشرة، ويعرض أجرة التوصيل لبقية المحافظات",
    en: "Sits directly under the hero and shows the all-provinces fee",
  },
  "dash.deliveryFeesHint": {
    ar: "تُحتسب تلقائياً على كل طلب حسب المحافظة",
    en: "Applied automatically to every order based on the province",
  },
  /* The visitors in the overview's period panel. They move with its
     day/month/year picker, and are the visitors report's own numbers. */
  "dash.audience": { ar: "زوار الموقع", en: "Site visitors" },
  /* What separates them from the all-time tiles below. */
  "dash.inPeriod": { ar: "خلال الفترة المحددة", en: "in the selected period" },
  "dash.visitsDetails": { ar: "كل التفاصيل", en: "Full details" },
  "dash.visits": { ar: "الزيارات", en: "Visits" },
  "dash.visitors": { ar: "الزوار", en: "Visitors" },
  "dash.visitorsHint": {
    ar: "كل من فتح الموقع، حتى بدون حساب أو طلب.",
    en: "Everyone who opened the site, even with no account or order.",
  },
  "dash.visitsSince": { ar: "بدأ العدّ في {day}.", en: "Counting began on {day}." },

  "dash.feeDefault": {
    ar: "الأجرة الافتراضية (لأي محافظة بلا سعر خاص)",
    en: "Default fee (any province with no price of its own)",
  },

  /* Per-province delivery fees. The admin prices the handful of provinces that
     differ; everything else falls back to the default fee above. */
  "dash.provinceFees": {
    ar: "أجور التوصيل حسب المحافظة",
    en: "Delivery fee by province",
  },
  "dash.provinceFeesHint": {
    ar: "حدّد المحافظات ثم اكتب السعر مرة واحدة، أو اكتب سعراً واحداً لإقليم كامل. المحافظة الفارغة تُحتسب بالأجرة الافتراضية.",
    en: "Tick the provinces and type the price once, or price a whole region in one go. A province left blank is charged the default fee.",
  },
  "dash.feeSelectHint": {
    ar: "حدّد محافظات لتسعيرها معاً",
    en: "Tick provinces to price them together",
  },
  "dash.feeSelected": { ar: "محدّدة:", en: "Selected:" },
  "dash.feeOnePrice": { ar: "سعر واحد", en: "One price" },
  "dash.feeApplySelected": { ar: "طبّق على المحدّدة", en: "Apply to selected" },
  "dash.feeSelectAll": { ar: "تحديد الكل", en: "Select all" },
  "dash.feeSelectNone": { ar: "إلغاء التحديد", en: "Clear selection" },
  "dash.feeProvincesLabel": { ar: "محافظة", en: "provinces" },
  /* Worded per region: "الإقليم" is the Kurdistan Region specifically, so the
     federal group has to name itself differently. See regionApplyKey(). */
  "dash.feeApply.federal": {
    ar: "طبّق على المحافظات",
    en: "Apply to these provinces",
  },
  "dash.feeApply.kurdistan": { ar: "طبّق على الإقليم", en: "Apply to the Region" },
  "dash.feeClear.federal": {
    ar: "إرجاع المحافظات للأجرة الافتراضية",
    en: "Reset these provinces to the default fee",
  },
  "dash.feeClear.kurdistan": {
    ar: "إرجاع الإقليم للأجرة الافتراضية",
    en: "Reset the Region to the default fee",
  },
  "dash.feeUseDefault": { ar: "إرجاع للافتراضي", en: "Reset to default" },
  /* Said of a province with no price of its own. Deliberately avoids the word
     "default": Karbala falls back to its own column, not to the default — see
     fallbackFor() in the province editor. The number is appended by the
     caller, so the tooltip always names the real price. */
  "dash.feeUsesDefault": {
    ar: "بلا سعر خاص — تُحتسب بـ",
    en: "No price of its own — charged",
  },
  "dash.feeDefaultNote": {
    ar: "الأجرة الافتراضية الحالية:",
    en: "Current default fee:",
  },
  /* The table arrives with a migration that may not have been run yet, and
     nothing else on this card saved — so it is named, not swallowed. */
  "dash.provinceFeesMigration": {
    ar: "جدول أجور المحافظات غير موجود في قاعدة البيانات بعد. شغّل docs/province-delivery-fees.sql في Supabase ثم أعد المحاولة — لم يتغيّر شيء، والتوصيل ما زال يُحتسب بالأجرة الافتراضية وأجرة كربلاء.",
    en: "The per-province fee table isn't in the database yet. Run docs/province-delivery-fees.sql in Supabase, then try again — nothing was changed, and delivery is still charged at the default and Karbala rates.",
  },

  /* Delivery regions. A grouping for PRICING only — it changes what the fee
     editor looks like, never what a province is called at checkout. */
  "province.region.federal": {
    ar: "المحافظات الاتحادية",
    en: "Federal provinces",
  },
  "province.region.kurdistan": {
    ar: "إقليم كردستان",
    en: "Kurdistan Region",
  },
  "dash.landingStats": {
    ar: "أرقام الصفحة الرئيسية",
    en: "Landing page stats",
  },
  "dash.landingStatsHint": {
    ar: "تظهر في أعلى الصفحة الرئيسية",
    en: "Shown at the top of the home page",
  },
  "dash.coupons": { ar: "أكواد الخصم", en: "Discount codes" },
  "dash.newCoupon": { ar: "كود جديد", en: "New code" },
  "dash.couponValue": { ar: "قيمة الخصم", en: "Discount" },
  "dash.couponMinSubtotal": { ar: "أقل مجموع", en: "Min subtotal" },
  "dash.couponUsageLimit": { ar: "حد الاستخدام", en: "Usage limit" },
  "dash.couponPerUser": { ar: "لكل زبون", en: "Per customer" },
  "dash.couponPerUserShort": { ar: "زبون", en: "customer" },
  "dash.couponUsed": { ar: "استُخدم", en: "used" },
  "dash.couponTargets": { ar: "زبائن محددون", en: "Specific customers" },
  "dash.couponTargetsHint": {
    ar: "إيميلات مفصولة بفواصل — اتركه فارغاً للجميع",
    en: "comma-separated emails — leave empty for everyone",
  },
  "dash.couponTargetsShort": { ar: "زبون", en: "targeted" },
  "dash.couponProducts": { ar: "منتجات محددة", en: "Specific products" },
  "dash.couponProductsHint": {
    ar: "اتركه فارغاً ليطبَّق على كل السلة",
    en: "leave empty to apply to the whole cart",
  },
  "dash.couponProductsShort": { ar: "منتج", en: "products" },
  /**
   * Honest about a limit of the current engine: place_order() and
   * preview_coupon() both apply the discount to the whole basket, so this
   * selection does not narrow what the code comes off. See the note in
   * docs/coupon-discount-base.sql.
   */
  "dash.couponProductsWarn": {
    ar: "تنبيه: الخصم يطبّق على كامل السلة حالياً حتّى مع تحديد منتجات.",
    en: "Note: the discount currently comes off the whole cart even when products are selected.",
  },
  "dash.couponNoUsers": {
    ar: "لم يُعثر على زبائن بهذه الإيميلات",
    en: "No customers matched those emails",
  },
  "dash.fieldSubcategories": { ar: "التصنيفات الفرعية", en: "Subcategories" },
  "dash.subcategoriesHint": { ar: "اختياري", en: "optional" },
  "dash.newSubcategory": { ar: "تصنيف فرعي جديد", en: "New subcategory" },
  "store.subcategory": { ar: "التصنيف الفرعي", en: "Subcategory" },
  "store.perPage": { ar: "لكل صفحة", en: "Per page" },
  // The store's two rows of filters: what the thing IS, and what it is ABOUT.
  "store.groupType": { ar: "نوع المنتج", en: "Product type" },
  "store.groupTheme": { ar: "الاهتمام", en: "Interest" },
  "store.manageFilters": { ar: "إدارة الفلاتر", en: "Manage filters" },
  "store.manageFiltersHint": {
    ar: "الحذف لا يمسح المنتجات — التصنيف يختفي من الفلاتر فقط",
    en: "Deleting never removes products — the entry just stops appearing in the filters",
  },
  "dash.catGroup": { ar: "سطر الفلتر", en: "Filter row" },
  "dash.catGroupHint": {
    ar: "اضغط على أي فئة لنقلها بين السطرين",
    en: "Tap a category to move it between the two rows",
  },
  "cart.coupon": { ar: "كود الخصم", en: "Discount code" },
  "cart.couponApply": { ar: "تطبيق", en: "Apply" },
  "cart.couponRemove": { ar: "إزالة", en: "Remove" },
  "cart.couponInvalid": { ar: "الكود غير صالح", en: "Invalid code" },
  "cart.couponExpired": {
    ar: "انتهت صلاحية الكود",
    en: "This code has expired",
  },
  "cart.couponMin": {
    ar: "لم تصل للحد الأدنى للطلب",
    en: "Order total is below the minimum",
  },
  "cart.couponUsed": {
    ar: "تم استهلاك هذا الكود",
    en: "This code has been used up",
  },
  "cart.couponLogin": {
    ar: "سجّل الدخول لاستخدام هذا الكود",
    en: "Sign in to use this code",
  },
  // The per-customer cap, which binds to the device, the account AND (at
  // checkout) the phone number — see lib/coupon-guard.ts. Worded as "you",
  // not "this device": at checkout the match is usually the number, and a
  // message blaming the device for a code the customer used from another one
  // reads as a bug rather than a rule.
  "cart.couponDeviceUsed": {
    ar: "سبق أن استخدمت هذا الكود — لا يمكن استخدامه مرة أخرى",
    en: "You've already used this code — it can't be used again",
  },
  "cart.couponScoped": {
    ar: "يطبَّق على منتجات محددة — يُحتسب النهائي عند الإتمام",
    en: "Applies to selected products — final amount is set at checkout",
  },
  // Shown under any checkout-time coupon refusal. The order was NOT placed;
  // the code is off the basket and the total on screen is the honest one.
  "cart.couponDropped": {
    ar: "لم يُرسل الطلب. أُزيل الكود من السلة — اضغط «إتمام الطلب» مرة أخرى للمتابعة بالسعر الظاهر الآن.",
    en: "Your order was not sent. The code was removed from the cart — press Order again to continue at the price shown now.",
  },
  "dash.volumePriced": { ar: "تسعير حسب العدد", en: "Price by count" },
  "dash.volumeLadder": { ar: "سلّم الأعداد", en: "Count ladder" },
  "dash.volumeLadderHint": {
    ar: "سلّم مشترك بين كل المنتجات المسعّرة حسب العدد — أضف أو احذف الدرجات كما تشاء",
    en: "Shared by every count-priced product — add or remove rungs freely",
  },
  "dash.saveLadder": { ar: "حفظ السلّم", en: "Save ladder" },
  "dash.volumePricedHint": {
    ar: "يُحسب سعر القطعة من سلّم الأعداد العام مع بقية المنتجات في نفس الطلب",
    en: "Unit price comes from the global count ladder, shared with other products in the same order",
  },
  "dash.tiers": { ar: "سلّم أسعار الكمية", en: "Quantity price ladder" },
  "dash.tierMinQty": { ar: "من كمية", en: "From qty" },
  "dash.tierPrice": { ar: "سعر القطعة", en: "Unit price" },
  "dash.addTier": { ar: "إضافة درجة", en: "Add tier" },
  "dash.surcharge": {
    ar: "زيادة سعر المقاوم للماء (د.ع)",
    en: "Waterproof surcharge (IQD)",
  },
  "dash.allowCustom": {
    ar: "السماح بصورة مخصصة من الزبون",
    en: "Allow customer's custom image",
  },

  // Offers manager
  "dash.offersTab": { ar: "العروض", en: "Offers" },
  "offer.new": { ar: "عرض جديد", en: "New offer" },
  "offer.kind.bundle": {
    ar: "اشترِ X واحصل على Y مجاناً",
    en: "Buy X get Y free",
  },
  "offer.kind.cart_percent": {
    ar: "خصم على مجموع السلة",
    en: "Cart total discount",
  },
  "offer.kind.cart_delivery": {
    ar: "توصيل مجاني/مخفّض",
    en: "Free/discounted delivery",
  },
  "offer.kind.flash": { ar: "عرض خاطف (مؤقت)", en: "Flash sale (timed)" },
  "offer.titleAr": { ar: "عنوان العرض (عربي)", en: "Offer title (Arabic)" },
  "offer.titleEn": { ar: "عنوان العرض (إنجليزي)", en: "Offer title (English)" },
  "offer.product": { ar: "المنتج", en: "Product" },
  "offer.buyQty": { ar: "اشترِ", en: "Buy" },
  "offer.freeQty": { ar: "مجاناً", en: "Get free" },
  "offer.minCart": { ar: "الحد الأدنى للسلة (د.ع)", en: "Minimum cart (IQD)" },
  "offer.percent": { ar: "نسبة الخصم %", en: "Discount %" },
  "offer.deliveryFee": {
    ar: "أجرة التوصيل (0 = مجاني)",
    en: "Delivery fee (0 = free)",
  },
  "offer.endsAt": { ar: "ينتهي في", en: "Ends at" },
  "offer.startsAt": { ar: "يبدأ في", en: "Starts at" },

  // Editing a live promo code (see updateCouponAction).
  "dash.couponEdit": { ar: "تعديل", en: "Edit" },
  "dash.couponEditing": { ar: "تعديل الكود", en: "Editing code" },
  "dash.couponCodeLocked": {
    ar: "لا يمكن تغيير اسم الكود — الطلبات السابقة وسجل الاستخدام مرتبطة به. لاسم جديد أنشئ كوداً جديداً.",
    en: "The code name can't change — past orders and the usage ledger are keyed to it. For a new name, create a new code.",
  },
  "dash.couponEditKeepsUsage": {
    ar: "التعديل يكمل الحملة الحالية: عداد الاستخدام لا يصفّر.",
    en: "Editing continues the current campaign — the usage count is not reset.",
  },
  "dash.couponName": { ar: "اسم الحملة (اختياري)", en: "Campaign name (optional)" },
  "dash.couponNotFound": {
    ar: "لم يعد هذا الكود موجوداً — حدّث الصفحة.",
    en: "This code no longer exists — refresh the page.",
  },
  "dash.couponSaveEdit": { ar: "حفظ التعديل", en: "Save changes" },
  "offer.create": { ar: "إنشاء العرض", en: "Create offer" },
  "offer.live": { ar: "فعّال", en: "Live" },
  "offer.off": { ar: "متوقف", en: "Off" },
  "offer.expired": { ar: "انتهى", en: "Expired" },
  "offer.delete": { ar: "حذف", en: "Delete" },
  "offer.empty": {
    ar: "لا عروض بعد — أنشئ أول عرض",
    en: "No offers yet — create your first",
  },

  // Order cards / bulk actions
  "dash.selectAll": { ar: "تحديد الكل", en: "Select all" },
  "dash.selected": { ar: "محدد", en: "selected" },
  "dash.nextStep": { ar: "الخطوة التالية", en: "Next step" },
  "dash.prevStep": { ar: "الخطوة السابقة", en: "Previous step" },
  "dash.itemsLabel": { ar: "القطع", en: "Items" },
  // Copies vs pieces. These are two different numbers on the same row and the
  // shop loses money when they are confused, so each says which it is.
  "dash.piecesChip": { ar: "قطعة", en: "pcs" },
  "dash.copiesTitle": {
    ar: "عدد النسخ المطلوبة — اصنع هذا السطر بهذا العدد من المرّات",
    en: "Copies to make — produce this line this many times",
  },
  "dash.piecesTitle": {
    ar: "عدد القطع المختلفة في هذا السطر. بدون علامة ×N فالمطلوب نسخة واحدة منها",
    en: "Distinct pieces on this line. With no ×N, one copy is wanted",
  },
  "dash.fromRequests": { ar: "من طلبات منفصلة عددها", en: "from separate requests:" },
  "dash.orderDetails": { ar: "تفاصيل الطلب", en: "Order details" },
  "dash.customerInfo": { ar: "بيانات الزبون", en: "Customer info" },
  "dash.downloadAll": { ar: "تحميل كل الصور", en: "Download all images" },
  "dash.downloading": { ar: "جارِ التحميل…", en: "Downloading…" },
  "dash.downloadError": {
    ar: "تعذّر تحميل الصور",
    en: "Couldn't download the images",
  },
  /**
   * The board offered a status the database does not know yet — i.e. this
   * deploy landed before docs/order-status-preparing.sql was run. Named
   * precisely, because the fix is one specific action by one specific person.
   */
  "dash.statusNeedsMigration": {
    ar: "هذه الحالة غير مضافة في قاعدة البيانات بعد. شغّل docs/order-status-preparing.sql في Supabase ثم أعد المحاولة — لم يتغير الطلب.",
    en: "This status isn't in the database yet. Run docs/order-status-preparing.sql in Supabase, then try again — the order was not changed.",
  },
  "dash.setStatus": { ar: "حالة الطلب", en: "Order status" },
  "dash.viewDetails": { ar: "عرض التفاصيل", en: "View details" },

  /* Artwork grouped per request, so a basket of stickers + brooches + posters
     is three labelled sets to print rather than one merged grid. */
  "dash.artworkTitle": { ar: "ملفات التنفيذ", en: "Files to print" },
  "dash.artworkHint": {
    ar: "كل طلب في مجموعة منفصلة، والمقاوم للماء مفصول عن العادي — نزّل ما تحتاجه الآن فقط.",
    en: "Each request is its own set, waterproof apart from regular — download only what you need right now.",
  },
  /* The finish, said only where it is a choice (stickers, posters). "Regular"
     is the shop's own word for the plain vinyl, so it reads as an instruction
     rather than as the absence of one. */
  "dash.finishRegular": { ar: "عادي", en: "Regular" },
  "dash.finishRegularLong": { ar: "عادي — غير مقاوم للماء", en: "Regular — not waterproof" },
  "dash.finishWaterproofCount": { ar: "{n} مقاوم للماء", en: "{n} waterproof" },
  "dash.finishRegularCount": { ar: "{n} عادي", en: "{n} regular" },
  "dash.downloadGroup": { ar: "تحميل هذه المجموعة", en: "Download this set" },
  "dash.downloadEverything": { ar: "تحميل الكل", en: "Download everything" },
  /* Print masters inside an order — admin only. The customer's tracking page
     shows the catalogue photos; this is the artwork they are produced from. */
  "dash.printDownloadGroup": {
    ar: "تحميل ملفات الطباعة",
    en: "Download the print files",
  },
  "dash.printMissing": {
    ar: "لا توجد ملفات طباعة لهذه التصاميم — أضفها من تعديل المنتج لتظهر هنا مع كل طلب.",
    en: "No print files for these designs — add them in the product editor and they'll appear here on every order.",
  },
  "dash.productDesigns": { ar: "تصاميم من المتجر", en: "Store designs" },
  /* Shown for orders placed before per-request grouping was recorded. Says the
     grouping is missing for THIS order, not that it is broken. */
  "dash.artworkUngrouped": {
    ar: "طلب قديم: الصور محفوظة مجمّعة دون تقسيم لكل نوع.",
    en: "Older order: its images were saved pooled together, without per-kind grouping.",
  },
  /* Appended to the above when that pooled set mixes both finishes — the item
     list still knows each line's, so point there. */
  "dash.artworkMixedFinish": {
    ar: "تضم قطعاً مقاومة للماء وأخرى عادية — راجع قائمة القطع أدناه لمعرفة أيّها.",
    en: "It mixes waterproof and regular pieces — see the item list below for which is which.",
  },
  "dash.manualOrders": { ar: "الطلبات اليدوية", en: "Manual orders" },
  "dash.manualRevenue": {
    ar: "إيرادات الطلبات اليدوية",
    en: "Manual order revenue",
  },
  "dash.manualBadge": { ar: "طلب يدوي", en: "Manual" },
  "dash.manualPriced": { ar: "سعر يدوي", en: "Manual price" },

  /* Confirm-by-WhatsApp: the button, plus the labels that make up the message
     body sent to the customer (see lib/order-message.ts). */
  "dash.whatsappConfirm": {
    ar: "تأكيد الطلب عبر واتساب",
    en: "Confirm via WhatsApp",
  },
  "dash.whatsappNoPhone": {
    ar: "رقم الزبون غير صالح للواتساب",
    en: "The customer's number isn't valid for WhatsApp",
  },
  "wa.greeting": {
    ar: "السلام عليكم معكم متجر رفوف, يسرنا أنكم طلبتم من المتجر, معلومات طلبكم كالتالي :",
    en: "Hello, this is rofoof. Thank you for your order — here are its details:",
  },
  "wa.confirmQuestion": {
    ar: "هل تريدون تأكيد الطلب؟",
    en: "Would you like to confirm the order?",
  },
  "wa.orderCode": { ar: "رقم الطلب", en: "Order number" },
  "wa.date": { ar: "التاريخ", en: "Date" },
  "wa.name": { ar: "الاسم", en: "Name" },
  "wa.phone": { ar: "الهاتف", en: "Phone" },
  "wa.province": { ar: "المحافظة", en: "Province" },
  "wa.address": { ar: "العنوان", en: "Address" },
  "wa.note": { ar: "ملاحظة", en: "Note" },
  "wa.items": { ar: "الطلبات", en: "Items" },
  "wa.subtotal": { ar: "المجموع الفرعي", en: "Subtotal" },
  "wa.discount": { ar: "الخصم", en: "Discount" },
  "wa.delivery": { ar: "التوصيل", en: "Delivery" },
  "wa.total": { ar: "الإجمالي", en: "Total" },
  "wa.free": { ar: "مجاناً", en: "free" },
  "wa.waterproof": { ar: "ضد الماء", en: "waterproof" },
  "wa.customImages": { ar: "صورة مرفقة", en: "attached images" },
  "wa.moreItems": { ar: "• و{n} طلبات أخرى", en: "• and {n} more items" },

  // Analytics
  "dash.statusDist": {
    ar: "توزيع حالات الطلبات",
    en: "Order status distribution",
  },
  "dash.salesRatio": { ar: "نسبة المبيعات", en: "Sales ratio" },
  "dash.customOrders": { ar: "الطلبات المخصصة", en: "Custom requests" },
  "dash.customRevenue": {
    ar: "إيراد الطلبات المخصصة",
    en: "Custom requests revenue",
  },
  "dash.productRevenue": { ar: "إيرادات المنتجات", en: "Product revenue" },
  "dash.productRevenueHint": {
    ar: "أسعار المنتجات بعد الخصم — بدون أجور التوصيل",
    en: "Product prices after discount — delivery excluded",
  },
  "dash.deliveryCollected": { ar: "أجور التوصيل", en: "Delivery fees" },
  "dash.grossRevenue": { ar: "الإجمالي مع التوصيل", en: "Total with delivery" },

  // Custom design requests
  "custom.title": { ar: "اطلب تصميمك الخاص", en: "Order your custom design" },
  "custom.cardHint": { ar: "صمّمها على كيفك", en: "Make it yours" },
  "cart.stickerMin": {
    ar: "طلب الستكرات المخصص في سلتك أقل من 10 ستكرات — احذفه وأعد إضافته بـ10 على الأقل.",
    en: "A custom sticker request in your cart is under 10 designs — remove it and re-add with at least 10.",
  },
  "custom.addImages": { ar: "أضف صورك", en: "Add your images" },
  "custom.tooBig": {
    ar: "صورة أكبر من 20MB تم تجاهلها",
    en: "An image over 20MB was skipped",
  },
  /**
   * Artwork never reached storage. Names the images as the thing that failed —
   * nothing else has been lost, the description and the type are still filled
   * in, and pressing again is the whole remedy. It replaces the raw
   * `upload_failed` that used to be shown to the shopper verbatim.
   */
  "custom.uploadFailed": {
    ar: "تعذّر رفع صورك، تأكد من الاتصال وحاول مجدداً",
    en: "Couldn't upload your images — check your connection and try again",
  },
  // Compact count beside a custom request in the cart. "× 6" read as "six
  // copies of it"; it is six separate designs, each made once.
  "custom.designsCount": { ar: "تصميم", en: "designs" },
  "custom.addToCart": { ar: "أضف إلى السلة", en: "Add to cart" },
  "custom.sending": {
    ar: "جارٍ رفع الصور…",
    en: "Uploading images…",
  },
  "custom.badge": { ar: "طلب مخصص", en: "Custom request" },
  "custom.imagesLabel": { ar: "الصور المرفقة", en: "Attached images" },

  /* Admin-only manual price on a custom request. Worded as "instead of", not
     "as well as": the typed number replaces the ladder rather than adjusting
     it, and an admin who reads it the other way would undercharge. */
  "custom.manualPrice": {
    ar: "تحديد السعر يدويًا",
    en: "Set the price manually",
  },
  "custom.manualPriceHint": {
    ar: "سعر ثابت للطلب كامل، يستبدل السعر المحسوب تلقائياً.",
    en: "A fixed price for the whole request, replacing the automatic one.",
  },
  "custom.manualPriceLabel": {
    ar: "سعر الطلب كامل",
    en: "Price for the whole request",
  },
  "custom.manualPriceAdmin": { ar: "للإدارة فقط", en: "Admin only" },
  "custom.manualPriceApplied": { ar: "سعر محدد يدويًا", en: "Manually priced" },

  /* Admin-only manual order — a job that isn't in the catalogue at all. */
  "manual.title": { ar: "طلب يدوي", en: "Manual order" },
  "manual.subtitle": {
    ar: "طلب خارج الكتالوك، بسعر تحدده أنت",
    en: "An off-catalogue job, priced by you",
  },
  "manual.cardHint": {
    ar: "أنشئ طلبًا وسعّره بنفسك",
    en: "Create and price it yourself",
  },
  "manual.badge": { ar: "طلب يدوي", en: "Manual" },
  "manual.adminOnly": { ar: "يظهر للإدارة فقط", en: "Visible to admins only" },
  "manual.name": { ar: "اسم العميل", en: "Customer name" },
  "manual.namePlaceholder": { ar: "الاسم الكامل", en: "Full name" },
  "manual.address": { ar: "العنوان", en: "Address" },
  "manual.addressPlaceholder": { ar: "أقرب نقطة دالة", en: "Nearest landmark" },
  "manual.jobTitle": { ar: "عنوان الطلب", en: "Order title" },
  "manual.jobTitlePlaceholder": {
    ar: "مثال: بوستر مقاس خاص",
    en: "e.g. custom-size poster",
  },
  "manual.description": { ar: "الوصف", en: "Description" },
  "manual.descPlaceholder": {
    ar: "اكتب تفاصيل الطلب: المقاسات، الكمية، أي ملاحظة للتنفيذ…",
    en: "Order details: sizes, quantity, any production notes…",
  },
  "manual.price": { ar: "السعر", en: "Price" },
  "manual.pricePlaceholder": { ar: "بالدينار العراقي", en: "In IQD" },
  "manual.addToCart": { ar: "أضف إلى السلة", en: "Add to cart" },
  "manual.required": {
    ar: "العنوان والسعر مطلوبان.",
    en: "A title and a price are required.",
  },
  /* The checkout still collects the phone and province — say so here, so the
     admin isn't surprised by a form they thought they'd already filled. */
  "manual.checkoutNote": {
    ar: "سيُطلب رقم الهاتف والمحافظة عند إتمام الطلب، والاسم والعنوان سيُعبّآن تلقائيًا.",
    en: "Checkout will ask for the phone and province; the name and address are prefilled from here.",
  },
  "manual.prefilled": { ar: "من الطلب اليدوي", en: "From the manual order" },
  /* Admin-facing checkout outcomes for hand-priced lines. Each says what to do,
     not just what failed. */
  "manual.forbidden": {
    ar: "الأسعار اليدوية للإدارة فقط. سجّل الدخول بحساب إداري أو احذف السطر اليدوي من السلة.",
    en: "Manual prices are admin-only. Sign in as an admin, or remove the manual line from the cart.",
  },
  "manual.unsupported": {
    ar: "قاعدة البيانات لم تُحدَّث بعد. شغّل docs/admin-manual-pricing.sql ثم أعد المحاولة.",
    en: "The database hasn't been updated yet. Run docs/admin-manual-pricing.sql, then try again.",
  },
  "manual.ignoredWarning": {
    ar: "تم إنشاء الطلب، لكن السعر اليدوي لم يُطبَّق — احتُسب السعر التلقائي. شغّل docs/admin-manual-pricing.sql وعدّل المجموع من لوحة التحكم.",
    en: "The order was created, but the manual price wasn't applied — it was billed automatically. Run docs/admin-manual-pricing.sql, then correct the total from the dashboard.",
  },

  // Discounts (buyer-facing)
  "product.off": { ar: "خصم", en: "OFF" },
  "product.from": { ar: "يبدأ من", en: "From" },
  "product.feature": { ar: "إضافة إلى المختارات", en: "Add to featured" },
  "product.unfeature": { ar: "إزالة من المختارات", en: "Remove from featured" },
  /* Short enough to ride on the photo as a badge — see the quick-view modal.
     The long form below is kept for screen readers and anywhere a full
     sentence still reads better. */
  "product.tapToExpandShort": { ar: "اضغط للتكبير", en: "Tap to expand" },
  "product.tapToExpand": {
    ar: "اضغط على الصورة لتكبيرها ورؤيتها كاملة",
    en: "Tap the image to expand and see it fully",
  },
  /* Connection trouble. Worded so a shopper blames their signal, not the shop —
     and always says what to do next, not just what went wrong. */
  "net.offline": {
    ar: "لا يوجد اتصال بالإنترنت",
    en: "No internet connection",
  },
  "net.checkOffline": {
    ar: "جهازك غير متصل بالإنترنت. شغّل الواي فاي أو بيانات الهاتف، ثم أعد تحميل الصفحة.",
    en: "Your device is offline. Turn on Wi-Fi or mobile data, then reload the page.",
  },
  "net.imageFailed": {
    ar: "تعذّر تحميل الصورة",
    en: "Couldn't load the image",
  },
  "net.checkWeak": {
    ar: "يبدو أن اتصالك بالإنترنت ضعيف. تحقّق من الاتصال ثم أعد تحميل الصفحة.",
    en: "Your internet connection looks weak. Check it, then reload the page.",
  },
  "net.retry": { ar: "إعادة المحاولة", en: "Try again" },
  "net.backOnline": { ar: "عاد الاتصال بالإنترنت", en: "You're back online" },
  "product.chooseItem": { ar: "اختر التصميم", en: "Pick a design" },
  "product.sizeAll": { ar: "حجم كل التصاميم", en: "Size for every design" },
  "product.allSize.large": { ar: "الكل كبير", en: "All large" },
  "product.allSize.small": { ar: "الكل صغير", en: "All small" },
  "product.sizeEach": { ar: "الحجم والعدد", en: "Size and quantity" },
  "product.chooseItems": { ar: "اختر التصاميم", en: "Pick your designs" },
  "product.waterproofOption": {
    ar: "نسخة مقاومة للماء",
    en: "Waterproof version",
  },
  "product.customImage": {
    ar: "اطبع تصميمك الخاص",
    en: "Print your own design",
  },
  "product.customImageHint": {
    ar: "ارفع صورة عالية الجودة وسنطبعها لك",
    en: "Upload a high-quality image and we'll print it",
  },
  "product.uploadCustom": { ar: "ارفع صورتك", en: "Upload your image" },
  "product.customUploaded": { ar: "تم رفع صورتك ✓", en: "Image uploaded ✓" },
  "product.tierTable": { ar: "سعر الكمية", en: "Volume pricing" },
  "product.perUnit": { ar: "للقطعة", en: "each" },

  // The by-count price ladder — see components/ui/price-ladder.tsx. The hint is
  // the load-bearing string: without it a row of "+1 +2 +4" boxes says nothing
  // about what makes the price move, and the shopper only finds out in the cart.
  "product.ladderPooled": {
    ar: "سعر القطعة ينزل كلما زاد عدد القطع — والعدد يُجمع من كل المنتجات المسعّرة حسب العدد في سلتك",
    en: "The unit price drops as the piece count rises — counted across every by-count product in your cart",
  },
  "product.ladderOwn": {
    ar: "سعر القطعة ينزل كلما زادت الكمية التي تختارها من هذا المنتج",
    en: "The unit price drops as you pick more of this product",
  },
  "product.ladderNow": { ar: "سعرك الآن", en: "Your price now" },
  "offer.endsIn": { ar: "ينتهي خلال", en: "Ends in" },
  "offer.discount": { ar: "خصم", en: "Save" },
  "offer.youSave": { ar: "توفّر", en: "You save" },
  "cart.free": { ar: "مجاناً", en: "FREE" },
  "cart.pieces": { ar: "قطعة", en: "pieces" },
  "cart.discount": { ar: "الخصم", en: "Discount" },
  "cart.freeDelivery": { ar: "توصيل مجاني", en: "Free delivery" },
  // A product (or one design of a package) was retired while it sat in the
  // basket. Named rather than flattened into "try again": the line is gone from
  // the cart by the time this shows, so the rest of the order still goes
  // through and the shopper is told why the total changed.
  "cart.unavailableOne": {
    ar: "عنصر في سلتك لم يعد متوفراً وتمّ حذفه. بقية الطلب جاهزة — أكمل الآن.",
    en: "An item in your cart is no longer available and was removed. The rest of your order is ready — go ahead and finish it.",
  },
  "cart.unavailableMany": {
    ar: "بعض العناصر في سلتك لم تعد متوفرة وتمّ حذفها. بقية الطلب جاهزة — أكمل الآن.",
    en: "Some items in your cart are no longer available and were removed. The rest of your order is ready — go ahead and finish it.",
  },
  /** Prefix used when we still know what the item was called. */
  "cart.unavailableNamed": {
    ar: "لم يعد متوفراً:",
    en: "No longer available:",
  },
  "cart.unavailableDismiss": { ar: "حسناً", en: "Got it" },
  "cart.outOfStock": {
    ar: "نفدت الكمية من أحد التصاميم في سلتك. عدّل الكمية أو احذف التصميم ثم أعد المحاولة.",
    en: "One of the designs in your cart just ran out. Adjust the quantity or remove it, then try again.",
  },
  "dash.changeImage": { ar: "تغيير الصورة", en: "Change image" },
  "dash.uploading": { ar: "جارٍ رفع الصورة…", en: "Uploading…" },
  "dash.fieldNameAr": { ar: "الاسم (عربي)", en: "Name (Arabic)" },
  "dash.fieldNameEn": { ar: "الاسم (إنجليزي)", en: "Name (English)" },
  "dash.fieldPrice": { ar: "السعر (د.ع)", en: "Price (IQD)" },
  "dash.fieldCategory": { ar: "الفئة", en: "Category" },
  "dash.fieldEmoji": { ar: "الرمز", en: "Emoji" },
  "dash.save": { ar: "حفظ المنتج", en: "Save product" },
  "dash.cancel": { ar: "إلغاء", en: "Cancel" },

  // Provinces (bilingual taxonomy — mirrors the `provinces` table)
  "province.baghdad": { ar: "بغداد", en: "Baghdad" },
  "province.basra": { ar: "البصرة", en: "Basra" },
  "province.nineveh": { ar: "نينوى", en: "Nineveh" },
  "province.erbil": { ar: "أربيل", en: "Erbil" },
  "province.najaf": { ar: "النجف", en: "Najaf" },
  "province.karbala": { ar: "كربلاء", en: "Karbala" },
  "province.kirkuk": { ar: "كركوك", en: "Kirkuk" },
  "province.anbar": { ar: "الأنبار", en: "Anbar" },
  "province.diyala": { ar: "ديالى", en: "Diyala" },
  "province.dhiqar": { ar: "ذي قار", en: "Dhi Qar" },
  "province.babil": { ar: "بابل", en: "Babil" },
  "province.wasit": { ar: "واسط", en: "Wasit" },
  "province.maysan": { ar: "ميسان", en: "Maysan" },
  "province.muthanna": { ar: "المثنى", en: "Muthanna" },
  "province.qadisiyah": { ar: "القادسية", en: "Qadisiyah" },
  "province.saladin": { ar: "صلاح الدين", en: "Saladin" },
  "province.sulaymaniyah": { ar: "السليمانية", en: "Sulaymaniyah" },
  "province.duhok": { ar: "دهوك", en: "Duhok" },

  // Checkout
  "checkout.title": { ar: "إتمام الطلب", en: "Checkout" },
  "checkout.name": { ar: "الاسم الكامل", en: "Full name" },
  "checkout.phone": { ar: "رقم الهاتف", en: "Phone number" },
  "checkout.province": { ar: "المحافظة", en: "Province" },
  "checkout.selectProvince": { ar: "اختر المحافظة", en: "Select a province" },
  "aria.prev": { ar: "السابق", en: "Previous" },
  "aria.next": { ar: "التالي", en: "Next" },

  // Disclosure for text the layout had to cut short — see components/ui/expandable-note.tsx.
  "text.more": { ar: "عرض المزيد", en: "Show more" },
  "text.less": { ar: "عرض أقل", en: "Show less" },
  "checkout.address": { ar: "العنوان", en: "Address" },
  "checkout.note": { ar: "ملاحظة (اختياري)", en: "Note (optional)" },
  "checkout.confirm": { ar: "تأكيد الطلب", en: "Place order" },
  "checkout.required": {
    ar: "الاسم ورقم الهاتف والمحافظة والعنوان مطلوبة لإتمام الطلب",
    en: "Name, phone, province and address are required to place an order",
  },
  "checkout.placing": { ar: "جارٍ الإرسال…", en: "Placing…" },
  "checkout.invalidPhone": {
    ar: "يجب أن يبدأ الرقم بـ07 ويتكوّن من 11 رقماً (مثال: 07701234567)",
    en: "Must start with 07 and be 11 digits (e.g. 07701234567)",
  },
  "checkout.phone2": {
    ar: "رقم هاتف احتياطي (اختياري)",
    en: "Backup phone (optional)",
  },
  "checkout.phone2Short": { ar: "احتياطي", en: "backup" },
  "checkout.phone2Hint": {
    ar: "رقم بديل نتواصل به إذا تعذّر الوصول إليك على الرقم الأول.",
    en: "An alternative number we'll try if we can't reach you on the first one.",
  },
  // Two different answers, because they need opposite advice. `stale` is only
  // used once the server has been ASKED whether the order landed and has said
  // no — see findRecentOrderAction.
  "checkout.stale": {
    ar: "انقطع الاتصال قبل إرسال الطلب، وتحقّقنا: لم يتم إنشاء أي طلب. سلتك محفوظة — حدّث الصفحة وأعد المحاولة.",
    en: "The connection dropped before the order was sent, and we checked — no order was created. Your cart is saved; refresh and try again.",
  },
  /** We could not reach the server to find out. Never claim either way. */
  "checkout.staleUnknown": {
    ar: "انقطع الاتصال ولم نتمكّن من التأكّد من وصول طلبك. لا تعد الطلب فوراً حتّى لا يتكرّر — حدّث الصفحة أوّلاً، أو راسلنا على واتساب.",
    en: "The connection dropped and we couldn't confirm whether your order arrived. Don't re-order straight away or it may be placed twice — refresh first, or message us on WhatsApp.",
  },
  "checkout.reload": { ar: "تحديث الصفحة", en: "Refresh page" },
  "checkout.back": { ar: "رجوع للسلة", en: "Back to cart" },
  "checkout.proceed": { ar: "متابعة الطلب", en: "Proceed to checkout" },
  "checkout.error": {
    ar: "تعذّر إتمام الطلب، حاول مجدداً",
    en: "Couldn't place the order, try again",
  },
  "checkout.successTitle": { ar: "تم استلام طلبك ✓", en: "Order received ✓" },
  "checkout.successHint": {
    ar: "احتفظ بكود الطلب لتتبّعه. سنتواصل معك عبر واتساب للتأكيد.",
    en: "Keep your order code to track it. We'll confirm via WhatsApp.",
  },
  "checkout.sendWhatsapp": { ar: "إرسال عبر واتساب", en: "Send via WhatsApp" },
  "checkout.copyCode": {
    ar: "اضغط لنسخ رقم الطلب",
    en: "Tap to copy your Order ID",
  },
  "checkout.codeCopied": { ar: "تم نسخ الرقم ✓", en: "Copied ✓" },
  "checkout.guestSaveId": {
    ar: "احتفظ برقم الطلب لتتبّعه لاحقاً من صفحة «طلباتي».",
    en: "Save your Order ID to track your order later from the Orders page.",
  },
  "checkout.done": { ar: "تم", en: "Done" },

  // Store pagination
  "store.prev": { ar: "السابق", en: "Previous" },
  "store.next": { ar: "التالي", en: "Next" },
  "store.page": { ar: "صفحة", en: "Page" },
  "store.of": { ar: "من", en: "of" },

  /* ------------------------------ Guided tour ------------------------------
     One string per stop along the shopper's journey — the running order lives
     in lib/tour/steps.ts. Kept short: this runs over a highlighted element on a
     phone, where a paragraph would cover the very thing it is pointing at. */
  "tour.step": { ar: "خطوة", en: "Step" },
  "tour.of": { ar: "من", en: "of" },
  "tour.next": { ar: "التالي", en: "Next" },
  "tour.back": { ar: "السابق", en: "Back" },
  /* The way out, and it says so. This used to be a bare × in the card's corner,
     which on a phone reads as "close this box" rather than "leave the tour" —
     the one thing a visitor who wants out needs to be sure of. Spelling it
     costs three characters and removes the guess. */
  "tour.skip": { ar: "تخطي", en: "Skip" },
  "tour.finish": { ar: "تم", en: "Done" },
  /* Shown over the travel veil while the walkthrough changes page — followed by
     the destination's own name, so it reads "Taking you to … the Store". */
  "tour.moving": { ar: "ننقلك إلى", en: "Taking you to" },
  "tour.replay": { ar: "إعادة الشرح التعريفي", en: "Replay the tour" },
  "tour.aria": { ar: "شرح تعريفي للمتجر", en: "Store walkthrough" },

  "tour.welcome.title": { ar: "أهلاً بك في رفوف", en: "Welcome to rofoof" },
  "tour.welcome.body": {
    ar: "متجر عراقي للستكرات والبروشات والميداليات والبوسترات. هذه الصفحة تعرّفك على المتجر بسرعة — والتوصيل لجميع المحافظات.",
    en: "An Iraqi shop for stickers, brooches, medals and posters. This page is your quick introduction — and we deliver to every province.",
  },
  "tour.start.title": { ar: "من أين تبدأ؟", en: "Where to start" },
  "tour.start.body": {
    ar: "ثلاثة أزرار تختصر كل شيء: «تسوّق الآن» يوديك لكل المنتجات، «تتبّع طلبك» يعرض لك حالة طلباتك، و«اطلب تصميمك الخاص» يحوّل صورك إلى ستكرات أو بروشات أو بوسترات.",
    en: "Three buttons cover almost everything: Shop now opens the full catalogue, Track order shows where your orders have got to, and Order your custom design turns your own images into stickers, brooches or posters.",
  },
  "tour.delivery.title": { ar: "التوصيل والأسعار", en: "Delivery and pricing" },
  "tour.delivery.body": {
    ar: "كلفة التوصيل واضحة من البداية قبل أي سعر، حتى لا تكون مفاجأة عند إتمام الطلب.",
    en: "The delivery cost is shown up front, before any price — so it's never a surprise at checkout.",
  },
  "tour.rails.title": {
    ar: "الأكثر طلباً ووصل حديثاً",
    en: "Most ordered and just landed",
  },
  "tour.rails.body": {
    ar: "هنا أكثر المنتجات طلباً ومجموعات مختارة وآخر ما وصل. اضغط أي منتج لرؤية صوره وتفاصيله.",
    en: "The best sellers, our curated picks, and the newest arrivals. Tap any item to see its photos and details.",
  },
  "tour.catalog.title": { ar: "تصفّح المنتجات", en: "Browse the products" },
  "tour.catalog.body": {
    ar: "كل الستكرات والبروشات والميداليات والبوسترات هنا. فلتر حسب النوع أو الفئة أو السعر، واضغط أي منتج لرؤية صوره وتفاصيله.",
    en: "Every sticker, brooch, medal and poster lives here. Filter by type, fandom or price, and tap any item to see its photos and specs.",
  },
  // Two stops, not one — see the note in lib/tour/steps.ts. Each is kept to
  // roughly two sentences: this is read standing in a shop, on a phone, and a
  // paragraph gets skipped whole.
  "tour.filters.title": { ar: "البحث والتصفية", en: "Search and filter" },
  "tour.filters.body": {
    ar: "تعرف شنو تريد؟ اكتب اسمه هنا. و«تصفية» تفتح أعلى سعر والمنتجات المقاومة للماء.",
    en: "Know what you want? Type its name here. Filter opens max price and waterproof-only.",
  },
  "tour.categories.title": { ar: "سطر للنوع وسطر للاهتمام", en: "One row for the kind, one for the interest" },
  "tour.categories.body": {
    ar: "الأول: شنو تريد؟ (ستكر، بوستر، بروش…) والثاني: عن شنو؟ (العاب، انمي، كرة قدم…). اختر من الاثنين وتحصل على ستكرات العاب، وعلامة + تفتح الأقسام الفرعية.",
    en: "The first asks what you want (sticker, poster, brooch…), the second what it's about (games, anime, football…). Pick from both and you get game stickers; the + opens a section's parts.",
  },
  "tour.special.title": { ar: "الطلب الخاص من صورك", en: "Special orders from your pictures" },
  "tour.special.body": {
    ar: "ستكرات وبروشات وميداليات وبوسترات نصنعها من صورك أنت، بهذه الخطوات الثلاث.",
    en: "Stickers, brooches, medals and posters made from your own pictures, in these three steps.",
  },
  "tour.specialCard.title": { ar: "اختر شنو نصنع لك", en: "Pick what we make for you" },
  "tour.specialCard.body": {
    ar: "اضغط البطاقة، اختر الحجم وارفع صورك. تشوف المعاينة والسعر قبل أن تضيفها للسلة.",
    en: "Tap the card, choose the size and add your pictures. You see a preview and the price before it goes in your cart.",
  },
  "tour.cart.title": { ar: "سلتك وإتمام الطلب", en: "Your cart and checkout" },
  "tour.cart.body": {
    ar: "كل ما تضيفه يتجمّع هنا مع تصاميمك المرفقة. راجع الطلب، أضف كود خصم إن كان عندك، ثم أكمل الطلب.",
    en: "Everything you add gathers here, attached designs included. Review it, add a discount code if you have one, then place the order.",
  },
  "tour.order.title": { ar: "كيف تطلب؟", en: "How to order" },
  "tour.order.body": {
    ar: "اضغط على المنتج لرؤية التفاصيل، أيقونة القلب تحفظه في المفضلة.",
    en: "Tap the item for details, The heart saves it to your favourites.",
  },
  "tour.favorites.title": { ar: "المفضلة", en: "Favourites" },
  "tour.favorites.body": {
    ar: "كل ما تحفظه بالقلب يتجمّع هنا، ويبقى محفوظًا في حسابك — تقدر ترجع له وتطلبه وقت ما تحب.",
    en: "Everything you heart gathers here and stays saved to your account — come back and order it whenever you like.",
  },
  "tour.replay.title": { ar: "تقدر تعيد الشرح", en: "You can replay this" },
  "tour.replay.body": {
    ar: "خلصنا! إذا حبيت تعيد هذا الشرح في أي وقت، اضغط هذا الزر في أسفل الصفحة.",
    en: "That's everything. If you'd like to see this walkthrough again, press this button at the bottom of the page.",
  },
  "tour.profile.title": { ar: "أكمل بياناتك", en: "Complete your details" },
  "tour.profile.body": {
    ar: "أضف رقمك ومحافظتك وعنوانك مرة واحدة، وسيُعبّأ تلقائيًا في كل طلب قادم — وتقدر تتابع طلباتك السابقة من هنا.",
    en: "Save your phone, province and address once and every future order fills them in for you — and track your past orders from here too.",
  },

  // Seasonal storefront (lib/seasons.ts, components/season)
  "season.title": { ar: "تأثيرات المواسم", en: "Seasonal effects" },
  "season.desc": {
    ar: "ثلج هادئ يتساقط خلف محتوى كل صفحات المتجر، وترحيب بالثلج والحلويات في الصفحة الرئيسية مرة واحدة في كل زيارة. خفيف على الهواتف الضعيفة، ويتوقف تلقائياً لمن فعّل تقليل الحركة.",
    en: "Calm snow drifting behind the content on every shop page, and a welcome flurry of snow and sweets on the home page once per visit. Light on weak phones, and off automatically for anyone who has reduced motion turned on.",
  },
  "season.christmas": { ar: "تأثيرات الكريسماس", en: "Christmas effects" },
  "season.christmasHint": {
    ar: "ثلج لامع بالأزرق والأبيض، وعصي حلوى وسكاكر في الترحيب.",
    en: "Glittering blue-and-white snow, with candy canes and sweets in the welcome.",
  },
  "season.none": { ar: "بدون تأثيرات", en: "No effects" },
  "season.noneHint": { ar: "المتجر بشكله المعتاد.", en: "The shop as it always looks." },
  "season.on": { ar: "تعمل الآن في المتجر", en: "Live on the shop" },
  "season.off": { ar: "متوقفة", en: "Off" },
  "season.toggle": { ar: "تشغيل أو إيقاف تأثيرات الموسم", en: "Turn seasonal effects on or off" },
  "season.previewCaption": {
    ar: "هكذا يتساقط الثلج خلف محتوى المتجر.",
    en: "This is how the snow falls behind the shop's content.",
  },
  "season.playIntro": { ar: "شغّل ترحيب الصفحة الرئيسية", en: "Play the home-page welcome" },
  "dash.storefront": { ar: "واجهة المتجر", en: "Storefront" },
  "dash.migrationSeasonal": {
    ar: "لم يُحفظ: شغّل الملف docs/00-RUN-THIS.sql في Supabase أولاً.",
    en: "Not saved: run docs/00-RUN-THIS.sql in Supabase first.",
  },
  "dash.migrationOfferScope": {
    ar: "عروض الأقسام وكل المنتجات تحتاج تشغيل الملف docs/offer-scope.sql في Supabase أولاً.",
    en: "Category and store-wide offers need docs/offer-scope.sql run in Supabase first.",
  },

  // Home-page message
  "note.title": { ar: "رسالة الصفحة الرئيسية", en: "Home-page message" },
  "note.add": { ar: "أضف رسالة للصفحة الرئيسية", en: "Add a home-page message" },
  "note.addHint": {
    ar: "تظهر تحت الواجهة مباشرة — خصم الكريسماس، عرض جديد، أو أي إعلان. يراها المشرف فقط الآن.",
    en: "Shows right under the hero — a Christmas discount, a new offer, any announcement. Only admins see this slot.",
  },
  "note.edit": { ar: "تعديل الرسالة", en: "Edit message" },
  "note.fieldAr": { ar: "النص بالعربي", en: "Arabic text" },
  "note.fieldEn": { ar: "النص بالإنجليزي (اختياري)", en: "English text (optional)" },
  "note.hint": {
    ar: "السطر الأول يظهر عنواناً كبيراً، والأسطر بعده نصاً توضيحياً أصغر (حتى 3 أسطر). الأرقام والنِّسب تُلوَّن تلقائياً، وكلما قصر العنوان كبر خطه.",
    en: "The first line shows as a large headline, the lines after it as smaller supporting text (up to 3 lines). Numbers and percentages are highlighted, and the shorter the headline, the larger it sets.",
  },
  "note.previewEmpty": { ar: "اكتب رسالتك لتظهر هنا…", en: "Type your message to see it here…" },
  "note.size": { ar: "حجم العنوان", en: "Headline size" },
  "note.tier0": { ar: "كبير جداً", en: "Extra large" },
  "note.tier1": { ar: "كبير", en: "Large" },
  "note.tier2": { ar: "متوسط", en: "Medium" },
  "note.tier3": { ar: "صغير", en: "Small" },
  "note.style": { ar: "شكل الرسالة", en: "Message style" },
  "note.style.rofoof": { ar: "ستايل رفوف", en: "rofoof style" },
  "note.style.christmas": { ar: "ستايل كرسمس", en: "Christmas style" },
  "note.show": { ar: "إظهار الرسالة في الصفحة الرئيسية", en: "Show on the home page" },
  "note.empty": { ar: "اكتب نصاً قبل إظهار الرسالة.", en: "Write something before showing the message." },
  "note.save": { ar: "حفظ الرسالة", en: "Save message" },
  "note.saved": { ar: "تم الحفظ", en: "Saved" },
  "note.cancel": { ar: "إلغاء", en: "Cancel" },

  // Offers: scope, presets, bulk actions
  "offer.scope": { ar: "يشمل", en: "Applies to" },
  "offer.scope.all": { ar: "كل المنتجات", en: "All products" },
  "offer.scope.category": { ar: "قسم", en: "Category" },
  "offer.scope.product": { ar: "منتج واحد", en: "One product" },
  "offer.scope.allProducts": { ar: "كل المنتجات", en: "everything" },
  "offer.scope.allHint": {
    ar: "يشمل كل منتجات المتجر ({n} منتجاً)، وأي منتج يُضاف لاحقاً.",
    en: "Covers every product in the shop ({n} now), and any product added later.",
  },
  "offer.scope.categoryHint": {
    ar: "يشمل كل منتجات القسم، بما فيها ما يُضاف إليه لاحقاً. الرقم بجانب القسم هو عدد منتجاته الآن.",
    en: "Covers every product in the category, including ones added later. The number is how many it has now.",
  },
  "offer.category": { ar: "القسم", en: "Category" },
  "offer.group.type": { ar: "حسب النوع", en: "By type" },
  "offer.group.theme": { ar: "حسب الموضوع", en: "By theme" },
  "offer.dur.day": { ar: "24 ساعة", en: "24 hours" },
  "offer.dur.3days": { ar: "3 أيام", en: "3 days" },
  "offer.dur.week": { ar: "أسبوع", en: "1 week" },
  "offer.dur.month": { ar: "حتى نهاية الشهر", en: "End of month" },
  "offer.optional": { ar: "اختياري", en: "optional" },
  "offer.titleAuto": {
    ar: "العنوان يُكتب تلقائياً من اختياراتك — عدّله إن أردت.",
    en: "The title writes itself from your choices — edit it if you like.",
  },
  "offer.needTitle": { ar: "اكتب عنوان العرض بالعربي والإنجليزي.", en: "Give the offer a title in both languages." },
  "offer.needProduct": { ar: "اختر المنتج.", en: "Pick the product." },
  "offer.needCategory": { ar: "اختر القسم.", en: "Pick the category." },
  "offer.needEnd": { ar: "العرض الخاطف يحتاج وقت انتهاء.", en: "A flash sale needs an end time." },
  "offer.invalid": { ar: "تحقق من القيم المدخلة.", en: "Check the values you entered." },
  "offer.stopAll": { ar: "إيقاف كل العروض", en: "Stop all offers" },
  "offer.stopAllConfirm": { ar: "اضغط للتأكيد", en: "Tap to confirm" },
  "offer.stoppedN": { ar: "أُوقف {n} عرضاً.", en: "{n} offers stopped." },
  "offer.clearEnded": { ar: "حذف المنتهية", en: "Clear ended" },
  "offer.filter.all": { ar: "الكل", en: "All" },
  "offer.filterEmpty": { ar: "لا توجد عروض بهذه الحالة.", en: "No offers in this state." },
  "coupon.stopAll": { ar: "إيقاف كل الأكواد", en: "Stop all codes" },
  "coupon.stoppedN": { ar: "أُوقف {n} كوداً.", en: "{n} codes stopped." },
  "list.showAll": { ar: "عرض الكل", en: "Show all" },
  "list.collapse": { ar: "طيّ القائمة", en: "Collapse" },
  "list.undo": { ar: "تراجع", en: "Undo" },

  // Special orders (/special, lib/special.ts)
  /* The phone tab bar's middle slot, 59px wide on the smallest screens: a name
     longer than this gets cut off. The full one is special.page.title. */
  "nav.special": { ar: "طلب خاص", en: "Special" },
  "special.page.title": { ar: "الطلب الخاص", en: "Special orders" },
  "special.page.tagline": {
    ar: "صمّم قطعتك بنفسك: ستكرات وبروشات وميداليات وبوسترات بصورك أنت.",
    en: "Design it yourself: stickers, brooches, medals and posters from your own pictures.",
  },
  "special.kind.sticker": { ar: "ستكرات", en: "Stickers" },
  "special.kind.brooch": { ar: "بروشات", en: "Brooches" },
  "special.kind.medal": { ar: "ميداليات", en: "Medals" },
  "special.kind.poster": { ar: "بوسترات", en: "Posters" },
  "special.kind.disc": { ar: "ميداليات أقراص", en: "Disc medals" },
  "special.kind.other": { ar: "قطع أخرى", en: "Other pieces" },
  "special.title.sticker": { ar: "اطلب ستكراتك الخاصة", en: "Order your custom stickers" },
  "special.title.brooch": { ar: "اطلب بروشاتك الخاصة", en: "Order your custom brooches" },
  "special.title.medal": { ar: "اطلب ميدالياتك الخاصة", en: "Order your custom medals" },
  "special.title.poster": { ar: "اطلب بوستراتك الخاصة", en: "Order your custom posters" },
  "special.title.disc": { ar: "اطلب ميداليات أقراصك الخاصة", en: "Order your custom disc medals" },
  "special.title.other": { ar: "اطلب قطعتك الخاصة", en: "Order your custom piece" },
  "special.sheet.large": { ar: "ورقة كبيرة", en: "Large sheet" },
  "special.sheet.small": { ar: "ورقة صغيرة", en: "Small sheet" },
  "special.size.large": { ar: "كبيرة", en: "Large" },
  "special.size.small": { ar: "صغيرة", en: "Small" },
  "special.brooch.large": { ar: "كبير", en: "Large" },
  "special.brooch.small": { ar: "صغير", en: "Small" },
  "special.unit.stickers": { ar: "ستكر", en: "stickers" },
  "special.unit.pieces": { ar: "قطعة", en: "pieces" },
  "special.perPiece": { ar: "للقطعة", en: "each" },
  "special.perSheet": { ar: "للورقة", en: "per sheet" },
  "special.perImage": { ar: "لكل صورة", en: "per picture" },
  "special.step1": { ar: "اختر النوع والحجم", en: "Pick a type and size" },
  "special.step2": { ar: "أرسل صورك وشوف المعاينة", en: "Send your pictures, see the preview" },
  "special.step3": { ar: "نصنعها ونوصلها لبابك", en: "We make it and deliver it" },
  "special.empty": { ar: "لا توجد طلبات خاصة متاحة حالياً.", en: "There are no special orders right now." },
  "special.about": { ar: "عن المنتج", en: "About this product" },
  "special.hint.sheet": { ar: "كل صورة تصير ستكر واحد، وتحدد العدد بعدها.", en: "Each picture becomes one sticker; you set how many after." },
  "special.hint.piece": { ar: "كل صورة تصير قطعة واحدة، وتحدد العدد بعدها.", en: "Each picture becomes one piece; you set how many after." },
  "special.disc.name": { ar: "اسم اللعبة أو القرص", en: "Game or disc name" },
  "special.disc.nameHint": {
    ar: "اكتب الجزء أيضاً حتى نصنع اللعبة الصحيحة: God\u00a0of\u00a0War\u00a02 وليس God\u00a0of\u00a0War فقط.",
    en: "Include the part, so we make the right one: God\u00a0of\u00a0War\u00a02, not just God\u00a0of\u00a0War.",
  },
  "special.disc.needName": { ar: "اكتب اسم اللعبة", en: "Write the game's name" },
  "special.disc.device": { ar: "الجهاز", en: "Device" },
  "special.disc.devicePick": { ar: "اختر الجهاز", en: "Choose the device" },
  "special.disc.deviceAny": { ar: "بدون تحديد، اختاروا أنتم", en: "No preference, you choose" },
  "special.disc.deviceNone": { ar: "الجهاز غير محدد", en: "No device chosen" },
  "special.disc.deviceOther": { ar: "جهاز آخر", en: "Another device" },
  "special.disc.deviceOtherHint": { ar: "جهاز آخر (اكتبه في الملاحظات)", en: "Another device (write it in the notes)" },
  "special.disc.group.computer": { ar: "كمبيوتر", en: "Computer" },
  "special.disc.group.old": { ar: "أجهزة ألعاب أخرى", en: "Other consoles" },
  "special.disc.group.players": { ar: "أفلام وموسيقى", en: "Films and music" },
  "special.disc.notePlaceholder": {
    ar: "مثلاً: غلاف معيّن، أو لون، أو نص تريد إضافته…",
    en: "e.g. a certain cover, a colour, or text to add…",
  },
  "special.disc.pictures": { ar: "صور توضيحية (اختياري)", en: "Reference pictures (optional)" },
  "special.disc.picturesHint": {
    ar: "فقط لنفهم طلبك بشكل أوضح. إذا لم ترسل صورة فلا مشكلة، نصممها لك من الاسم.",
    en: "Only to show us more clearly what you want. Sending none is fine: we design it from the name.",
  },
  "special.disc.picture": { ar: "صورة توضيحية", en: "Reference picture" },
  "special.zoom": { ar: "كبّر المعاينة", en: "See it larger" },
  "special.size": { ar: "الحجم", en: "Size" },
  "special.holds": { ar: "تتسع لـ {n} ستكر · أقل طلب {m}", en: "Holds {n} stickers · minimum {m}" },
  "special.sheet": { ar: "ورقة", en: "Sheet" },
  "special.addSheet": { ar: "ورقة جديدة", en: "New sheet" },
  "special.removeSheet": { ar: "حذف الورقة", en: "Remove sheet" },
  "special.duplicate": { ar: "كرّر الورقة", en: "Duplicate sheet" },
  "special.leave": {
    ar: "اضغط إغلاق مرة أخرى للخروج — طلبك لم يُضف إلى السلة بعد.",
    en: "Press close again to leave — your order isn't in the cart yet.",
  },
  "special.fill": { ar: "املأ الورقة", en: "Fill the sheet" },
  "special.count": { ar: "{n} من {cap}", en: "{n} of {cap}" },
  "special.addMore": { ar: "أضف {n} ستكر على الأقل", en: "Add at least {n} more" },
  "special.under": { ar: "أضف {n} على الأقل لتكتمل هذه الورقة.", en: "Add at least {n} more to complete this sheet." },
  "special.over": { ar: "الورقة تتسع لـ {cap} فقط — قلّل {n}.", en: "This sheet only holds {cap} — remove {n}." },
  "special.previewNote": {
    ar: "معاينة تقريبية؛ المقاسات والألوان النهائية تُضبط عند الطباعة.",
    en: "An approximate preview; final sizes and colours are set in print.",
  },
  "special.viewSheet": { ar: "شوف الورقة", en: "See the sheet" },
  "special.hideSheet": { ar: "إخفاء الورقة", en: "Hide the sheet" },
  "special.png": { ar: "تحميل الورقة PNG", en: "Download sheet (PNG)" },
  "special.pngBusy": { ar: "نجهّز الورقة…", en: "Preparing the sheet…" },
  "special.pngReady": { ar: "الورقة جاهزة، اضغط للحفظ", en: "Ready, tap to save" },
  "special.pngFailed": { ar: "لم تصل كل الصور، اضغط مرة أخرى", en: "Some pictures didn't arrive. Try again" },
  "special.sheetHeader": { ar: "ستكرات حسب الطلب", en: "Stickers on demand" },
  "special.note": { ar: "ملاحظات للطلب (اختياري)", en: "Notes for your order (optional)" },
  "special.notePlaceholder": {
    ar: "مثلاً: حواف بيضاء للستكرات، أو نص تريد إضافته…",
    en: "e.g. white borders on the stickers, or text to add…",
  },
  "special.total": { ar: "المجموع", en: "Total" },
  "special.converting": { ar: "نجهّز صورك…", en: "Getting your pictures ready…" },
  "special.maxDesigns": { ar: "الحد الأعلى {n} تصميماً في الطلب الواحد.", en: "Up to {n} designs in one request." },
  "special.badge": { ar: "طلب خاص", en: "Special order" },
  "orders.shopItems": { ar: "منتجات من المتجر", en: "From the shop" },
  "special.disc.noteTitle": { ar: "ملاحظات الزبون", en: "Customer's notes" },
  "dash.copyName": { ar: "نسخ الاسم", en: "Copy name" },
  "dash.copied": { ar: "نُسخ", en: "Copied" },
  "dash.downloadReferences": { ar: "تنزيل الصور التوضيحية", en: "Download the reference pictures" },
  "dash.discNoPictures": { ar: "لم يرسل الزبون صوراً، يُصمَّم من الاسم.", en: "No pictures sent: design it from the name." },
  "dash.downloadRequest": { ar: "نزّل صور هذا الطلب كاملة", en: "Download this request's pictures" },
  "special.checkoutError": {
    ar: "لم نتمكن من تأكيد أحد الطلبات الخاصة. افتحه وتأكد من عدد الستكرات أو الأحجام، ثم حاول مرة أخرى.",
    en: "We couldn't confirm one of your special orders. Check its sticker counts or sizes, then try again.",
  },

  // Sections (lib/sections.ts, /section/<code>)
  "section.strip": { ar: "أقسامنا", en: "Our sections" },
  "section.more": { ar: "أقسام أخرى", en: "More sections" },
  "section.byType": { ar: "حسب النوع", en: "By type" },
  "section.byTheme": { ar: "حسب الاهتمام", en: "By interest" },
  "section.edit": { ar: "تعديل القسم", en: "Edit section" },
  "section.ownHint": { ar: "من صورك أنت، وتشاهد المعاينة قبل الطلب.", en: "From your own pictures, with a preview before you order." },
  "section.ownHintDisc": { ar: "اكتب اسم اللعبة والجهاز، ونحن نصمم الغلاف.", en: "Name the game and the device, and we design the cover." },
  "section.count": { ar: "{n} منتج", en: "{n} products" },
  "section.empty": { ar: "منتجات هذا القسم في الطريق.", en: "Products for this section are on the way." },
  "section.browseStore": { ar: "تصفّح المتجر كاملاً", en: "Browse the whole store" },
  "sound.play": { ar: "شغّل الموسيقى", en: "Play music" },
  "sound.mute": { ar: "أوقف الموسيقى", en: "Turn music off" },

  // Welcome back
  "welcome.title": { ar: "اشتقنا لك!", en: "We missed you!" },
  "welcome.body": {
    ar: "هذا أحدث ما وصل إلى رفوفنا وأنت غايب.",
    en: "Here's what reached our shelves while you were away.",
  },
  "welcome.cta": { ar: "شوف كل الجديد ({n})", en: "See everything new ({n})" },
  "welcome.later": { ar: "لاحقاً", en: "Later" },

  // Notifications bell
  "notif.title": { ar: "الإشعارات", en: "Notifications" },
  "notif.titleNew": { ar: "الإشعارات، الجديد منها: {n}", en: "Notifications, {n} new" },
  "notif.isNew": { ar: "جديد", en: "New" },
  "notif.failed": { ar: "لم نتمكن من تحميل الإشعارات.", en: "Notifications didn't load." },
  "notif.retry": { ar: "حاول مرة أخرى", en: "Try again" },
  "notif.empty": { ar: "لا توجد إشعارات بعد", en: "Nothing here yet" },
  "notif.emptyHint": {
    ar: "حالة طلباتك والمنتجات الجديدة ورسائل المتجر تظهر هنا.",
    en: "Your order updates, new products and messages from the shop appear here.",
  },
  "notif.order": { ar: "طلبك {code}", en: "Order {code}" },
  "notif.new": { ar: "منتجات جديدة ({n})", en: "New products ({n})" },
  "notif.newBody": { ar: "وصلت منذ آخر زيارة لك.", en: "Arrived since your last visit." },
  "notif.signIn": { ar: "سجّل الدخول لتصلك تحديثات طلباتك على كل أجهزتك.", en: "Sign in to get your order updates on every device." },
  // Notifications on the phone itself: what they say…
  "push.hello.title": { ar: "الإشعارات مفعّلة", en: "Notifications are on" },
  "push.hello.body": { ar: "هنا تصلك تحديثات طلباتك وجديد رفوف.", en: "Your order updates and rofoof news arrive here." },
  "push.accepted.title": { ar: "تم قبول طلبك", en: "Your order is accepted" },
  "push.accepted.body": { ar: "طلب {code}: سنبدأ بتجهيزه.", en: "Order {code}: we're about to start on it." },
  "push.preparing.title": { ar: "نجهّز طلبك الآن", en: "We're preparing your order" },
  "push.preparing.body": { ar: "طلب {code} قيد التجهيز.", en: "Order {code} is being made ready." },
  "push.shipped.title": { ar: "طلبك في الطريق إليك", en: "Your order is on its way" },
  "push.shipped.body": { ar: "طلب {code} خرج للتوصيل. أبقِ هاتفك قريباً منك.", en: "Order {code} is out for delivery. Keep your phone close." },
  "push.delivered.title": { ar: "وصل طلبك", en: "Your order has arrived" },
  "push.delivered.body": { ar: "تم تسليم طلب {code}. نتمنى أن يعجبك!", en: "Order {code} was delivered. We hope you love it!" },
  // …and turning them on
  "push.title": { ar: "فعّل إشعارات رفوف", en: "Turn on rofoof notifications" },
  "push.body": {
    ar: "تعرف بكل خطوة يصلها طلبك، ولا تفوتك العروض والمنتجات الجديدة.",
    en: "Know every step your order takes, and never miss an offer or a new product.",
  },
  "push.enable": { ar: "تفعيل الإشعارات", en: "Turn on notifications" },
  "push.allow": { ar: "سيسألك جهازك بعدها: اختر «سماح».", en: "Your device asks next: choose Allow." },
  "push.working": { ar: "جارٍ التفعيل…", en: "Turning on…" },
  "push.done.title": { ar: "الإشعارات مفعّلة", en: "Notifications are on" },
  "push.done.body": { ar: "أرسلنا لك أول إشعار الآن.", en: "We just sent you the first one." },
  "push.failed": {
    ar: "لم يكتمل التفعيل. تأكد من اتصالك وحاول مرة أخرى.",
    en: "That didn't go through. Check your connection and try again.",
  },
  "push.unanswered": {
    ar: "لم يصلنا الإذن بعد. اضغط «تفعيل الإشعارات» مرة أخرى واختر «سماح».",
    en: "We don't have permission yet. Press Turn on notifications again and choose Allow.",
  },
  "push.install.title": { ar: "ثبّت رفوف لتصلك الإشعارات", en: "Install rofoof to get notifications" },
  "push.install.body": {
    ar: "الآيفون يعطي الإشعارات للتطبيقات الموجودة على الشاشة الرئيسية فقط.",
    en: "An iPhone gives notifications only to apps on the home screen.",
  },
  "push.install.step4": { ar: "افتح رفوف من شاشتك الرئيسية وفعّل الإشعارات", en: "Open rofoof from your home screen and turn them on" },
  "push.blocked.title": { ar: "الإشعارات محظورة على هذا الجهاز", en: "Notifications are blocked on this device" },
  "push.blocked.body": { ar: "اسمح بها من الإعدادات بهذه الخطوات:", en: "Allow them from the settings:" },
  "push.ios.step1": { ar: "افتح إعدادات الآيفون ثم «الإشعارات»", en: "Open iPhone Settings, then Notifications" },
  "push.ios.step2": { ar: "اختر رفوف وفعّل «السماح بالإشعارات»", en: "Choose rofoof and turn on Allow Notifications" },
  "push.ios.step3": {
    ar: "لم تجد رفوف في القائمة؟ احذفه من شاشتك الرئيسية وأضفه من جديد",
    en: "rofoof isn't listed? Remove it from your home screen and add it again",
  },
  "push.app.step1": { ar: "اضغط مطولاً على أيقونة رفوف واختر «معلومات التطبيق»", en: "Press and hold the rofoof icon and choose App info" },
  "push.app.step2": { ar: "افتح «الإشعارات» وفعّلها", en: "Open Notifications and turn them on" },
  "push.app.step3": { ar: "ارجع إلى رفوف", en: "Come back to rofoof" },
  "push.web.step1": { ar: "اضغط على الأيقونة بجانب عنوان الموقع في المتصفح", en: "Tap the icon beside the site's address in your browser" },
  "push.web.step2": { ar: "افتح «الأذونات» ثم «الإشعارات»", en: "Open Permissions, then Notifications" },
  "push.web.step3": { ar: "اختر «سماح» وارجع إلى رفوف", en: "Choose Allow and come back to rofoof" },
  "push.row.ask": { ar: "استلم الإشعارات على جهازك", en: "Get notifications on this device" },
  "push.row.on": { ar: "الإشعارات مفعّلة على هذا الجهاز", en: "Notifications are on for this device" },
  "push.row.enable": { ar: "تفعيل", en: "Turn on" },
  "push.row.off": { ar: "إيقاف", en: "Turn off" },
  "push.row.how": { ar: "طريقة التفعيل", en: "How to" },

  "notif.now": { ar: "الآن", en: "now" },
  "notif.minutes": { ar: "قبل {n} د", en: "{n}m ago" },
  "notif.hours": { ar: "قبل {n} س", en: "{n}h ago" },
  "notif.days": { ar: "قبل {n} يوم", en: "{n}d ago" },

  // Dashboard: shared by the editors below
  "dash.unsaved": { ar: "اضغط إغلاق مرة أخرى للخروج بدون حفظ.", en: "Press close again to leave without saving." },
  "dash.media.add": { ar: "أضف صورة", en: "Add photo" },
  "dash.media.cover": { ar: "الغلاف", en: "Cover" },
  "dash.media.makeCover": { ar: "اجعلها الغلاف", en: "Make it the cover" },
  "dash.media.failed": {
    ar: "لم تُرفع الصورة. تأكد من الاتصال وحاول مرة أخرى.",
    en: "The photo didn't upload. Check your connection and try again.",
  },
  "dash.saveFailed": { ar: "لم يُحفظ. حاول مرة أخرى.", en: "Not saved. Try again." },
  "dash.edit": { ar: "تعديل", en: "Edit" },

  // Dashboard: special orders
  "dash.special": { ar: "الطلبات الخاصة", en: "Special orders" },
  "dash.special.hint": {
    ar: "كل بطاقة هنا منتج عام يطلبه الزبون بصوره: ستكرات، بروشات، ميداليات… وأنت تختار نوعه وقياساته وصورته وسعره.",
    en: "Each card is one general product customers order with their own pictures: stickers, brooches, medals… You choose its type, sizes, picture and price.",
  },
  "dash.special.new": { ar: "منتج خاص جديد", en: "New special product" },
  "dash.special.edit": { ar: "تعديل المنتج الخاص", en: "Edit special product" },
  "dash.special.emptyHint": {
    ar: "أضف أول منتج ليظهر في صفحة الطلب الخاص.",
    en: "Add the first one and it appears on the Special orders page.",
  },
  "dash.special.kind": { ar: "النوع", en: "Type" },
  "dash.special.kindLocked": { ar: "لا يمكن تغيير النوع بعد الإنشاء؛ أنشئ منتجاً جديداً.", en: "The type can't change after creation; make a new product." },
  "dash.special.nameAr": { ar: "الاسم (عربي)", en: "Name (Arabic)" },
  "dash.special.nameEn": { ar: "الاسم (إنجليزي، اختياري)", en: "Name (English, optional)" },
  "dash.special.descAr": { ar: "الوصف (عربي)", en: "Description (Arabic)" },
  "dash.special.descEn": { ar: "الوصف (إنجليزي، اختياري)", en: "Description (English, optional)" },
  "dash.special.picture": { ar: "صورة البطاقة", en: "Card picture" },
  "dash.special.pictureHint": {
    ar: "تظهر على بطاقة المنتج فقط. بدونها تُرسم القطعة بشعار رفوف.",
    en: "Shown on the product's card only. Without one, the piece is drawn with the rofoof logo.",
  },
  "dash.special.sizes": { ar: "القياسات", en: "Sizes" },
  "dash.special.sizesBoth": { ar: "قياسين", en: "Two sizes" },
  "dash.special.sizesBothHint": { ar: "كبير وصغير، ولكل واحد سعره", en: "Large and small, each with its price" },
  "dash.special.sizesOne": { ar: "قياس واحد", en: "One size" },
  "dash.special.sizesOneHint": { ar: "سعر واحد، والزبون لا يختار", en: "One price, nothing for the customer to pick" },
  "dash.special.whichSheet": { ar: "أي ورقة؟", en: "Which sheet?" },
  "dash.special.priceLarge": { ar: "سعر الورقة الكبيرة (30 ستكر)", en: "Large sheet price (30 stickers)" },
  "dash.special.priceSmall": { ar: "سعر الورقة الصغيرة (15 ستكر)", en: "Small sheet price (15 stickers)" },
  "dash.special.pricePiece": { ar: "سعر القطعة", en: "Price per piece" },
  "dash.special.priceBig": { ar: "سعر القياس الكبير", en: "Large size price" },
  "dash.special.priceLittle": { ar: "سعر القياس الصغير", en: "Small size price" },
  "dash.special.perSticker": { ar: "سعر كل ستكر (يُضاف لسعر الورقة)", en: "Price per sticker (added to the sheet)" },
  "dash.special.perStickerHint": { ar: "اتركه 0 ليبقى سعر الورقة ثابتاً مهما كان عدد الستكرات.", en: "Leave it 0 to keep one price per sheet, however many stickers." },
  "dash.special.eachSticker": { ar: "كل ستكر", en: "Each sticker" },
  "dash.special.example": { ar: "ما يدفعه الزبون:", en: "What the customer pays:" },
  "dash.special.exampleSheet": { ar: "{sheet} فيها {n} ستكر", en: "{sheet} with {n} stickers" },
  "dash.special.priceImage": { ar: "سعر الصورة", en: "Price per picture" },
  "dash.special.waterproof": { ar: "إضافة مقاوم للماء", en: "Waterproof add-on" },
  "dash.special.waterproofHint": { ar: "اتركها فارغة إذا لم يتوفر.", en: "Leave empty if it isn't offered." },
  "dash.special.active": { ar: "ظاهر للزبائن", en: "Visible to customers" },
  "dash.special.save": { ar: "حفظ المنتج", en: "Save product" },
  "dash.special.empty": { ar: "لم تُنشئ أي منتج خاص بعد.", en: "You haven't made any special product yet." },
  "dash.special.needName": { ar: "اكتب اسم المنتج.", en: "Give the product a name." },
  "dash.special.needPrice": { ar: "حدد السعر.", en: "Set a price." },
  "dash.special.missing": {
    ar: "لتفعيل هذه الصفحة شغّل الملف docs/00-RUN-THIS.sql في Supabase.",
    en: "To turn this page on, run docs/00-RUN-THIS.sql in Supabase.",
  },
  "dash.special.up": { ar: "تقديم", en: "Move earlier" },
  "dash.special.down": { ar: "تأخير", en: "Move later" },
  "dash.special.delete": { ar: "حذف", en: "Delete" },
  "dash.special.deleteThis": { ar: "حذف هذا المنتج", en: "Delete this product" },
  "dash.special.deleteAsk": { ar: "حذف «{name}»؟", en: "Delete “{name}”?" },
  "dash.special.deleted": { ar: "حُذف «{name}»", en: "“{name}” deleted" },
  "dash.deleteYes": { ar: "نعم، احذف", en: "Yes, delete" },
  "dash.migrationSpecial": {
    ar: "لم يُحفظ: شغّل الملف docs/00-RUN-THIS.sql في Supabase أولاً.",
    en: "Not saved: run docs/00-RUN-THIS.sql in Supabase first.",
  },

  // Dashboard: sections
  "dash.sections": { ar: "صفحات الأقسام", en: "Section pages" },
  "dash.sections.hint": {
    ar: "لكل قسم وقسم فرعي صورته وأشكاله المتساقطة وموسيقاه.",
    en: "Every section and sub-section can have its own picture, falling shapes and music.",
  },
  "dash.sections.missing": {
    ar: "شغّل الملف docs/00-RUN-THIS.sql في محرر SQL في Supabase مرة واحدة حتى تُحفظ صورة القسم والموسيقى الافتتاحية.",
    en: "Run docs/00-RUN-THIS.sql once in Supabase's SQL editor so section pictures and the opening track can be saved.",
  },
  "dash.sections.partDefault": { ar: "نفس شكل القسم الذي يتبعه", en: "Same look as its section" },
  "dash.sections.partHint": {
    ar: "ما تتركه فارغاً هنا يأخذ من القسم الذي يتبعه.",
    en: "Anything you leave empty here comes from the section it belongs to.",
  },
  "dash.sections.default": { ar: "الشكل الأساسي", en: "Default look" },
  "dash.sections.hasImage": { ar: "صورة واجهة", en: "Banner picture" },
  "dash.sections.hasCover": { ar: "صورة قسم", en: "Section picture" },
  "dash.sections.hasShapes": { ar: "أشكال خاصة: {n}", en: "Own shapes: {n}" },
  "dash.sections.edit": { ar: "تعديل: {name}", en: "Edit: {name}" },
  "dash.sections.remove": { ar: "إزالة", en: "Remove" },
  "dash.sections.home": { ar: "الصفحة الرئيسية", en: "Home page" },
  "dash.sections.open": { ar: "فتح الصفحة", en: "Open page" },
  "dash.sections.image": { ar: "اختر صورة", en: "Choose a picture" },
  "dash.sections.panel": { ar: "صورة الواجهة", en: "Banner picture" },
  "dash.sections.panelHint": { ar: "تملأ الواجهة أعلى صفحة القسم خلف العنوان. الأفضل صورة عرضية.", en: "Fills the banner at the top of the page, behind the title. Wide works best." },
  "dash.sections.cover": { ar: "صورة القسم", en: "Section picture" },
  "dash.sections.coverHint": { ar: "على الرف في الصفحة الرئيسية وداخل واجهة القسم. الأفضل صورة طولية.", en: "On the home page's shelf and inside the section's banner. Upright works best." },
  "dash.sections.replace": { ar: "استبدال", en: "Replace" },
  "dash.sections.titleAr": { ar: "عنوان الصفحة بالعربي (اختياري)", en: "Page title in Arabic (optional)" },
  "dash.sections.titleEn": { ar: "عنوان الصفحة بالإنجليزي (اختياري)", en: "Page title in English (optional)" },
  "dash.sections.taglineAr": { ar: "سطر تعريفي بالعربي (اختياري)", en: "Tagline in Arabic (optional)" },
  "dash.sections.taglineEn": { ar: "سطر تعريفي بالإنجليزي (اختياري)", en: "Tagline in English (optional)" },
  "dash.sections.particles": { ar: "الأشكال المتساقطة", en: "Falling shapes" },
  "dash.sections.particlesHint": {
    ar: "ارفع صور PNG بخلفية شفافة وستتساقط في هذه الصفحة. بدونها تتساقط أشكال الموسم إن كان مفعّلاً.",
    en: "Upload PNGs with a transparent background and they'll fall on this page. Without them, the season's shapes fall, if one is on.",
  },
  "dash.sections.shape": { ar: "شكل", en: "Shape" },
  "dash.sections.music": { ar: "الموسيقى", en: "Music" },
  "dash.sections.opaque": {
    ar: "إحدى الصور بلا خلفية شفافة، فستتساقط كمربع كامل. صورة PNG مفرّغة أجمل.",
    en: "One picture has no transparent background, so it will fall as a full square. A cut-out PNG looks better.",
  },
  "dash.sections.musicHint": {
    ar: "ملف mp3 من جهازك، ونصغّر حجمه قبل حفظه. تبدأ مع أول لمسة في الصفحة، وللزبون زر لإيقافها. المقطع القصير أفضل، فأغلب الزبائن على بيانات الهاتف.",
    en: "An mp3 from your device; it is made smaller before it is saved. It starts with the first tap on the page, and customers can turn it off. A short clip is best: most customers are on mobile data.",
  },
  "dash.sections.audioFailed": {
    ar: "لم يُرفع الملف. تأكد من الاتصال وحاول مرة أخرى.",
    en: "The file didn't upload. Check your connection and try again.",
  },
  "dash.sections.audioBig": {
    ar: "حجم الملف {n} ميغابايت، وقد يتأخر على الاتصال الضعيف.",
    en: "This file is {n} MB and may be slow to start on a weak connection.",
  },
  "dash.sections.musicTitle": { ar: "اسم المقطع (اختياري)", en: "Track name (optional)" },
  "dash.sections.audio": { ar: "اختر ملف mp3", en: "Choose an mp3" },
  "dash.sections.volume": { ar: "قوة الصوت", en: "Volume" },
  "dash.sections.loop": { ar: "تكرار الموسيقى", en: "Loop the music" },
  "dash.sections.loopHint": {
    ar: "بدونه تُعزف مرة واحدة ثم تتوقف. وموسيقى الفلتر الفرعي تُعزف كلما اختاره الزبون.",
    en: "Without it, it plays once and stops. A sub-filter's music plays each time a customer picks it.",
  },
  "dash.sections.badAudio": { ar: "اختر ملف mp3 لا يزيد عن ربع ساعة.", en: "Choose an mp3 of 15 minutes or less." },
  "dash.sections.save": { ar: "حفظ القسم", en: "Save section" },
  "dash.sections.shrinking": { ar: "نصغّر الملف…", en: "Making it smaller…" },
  "dash.sections.uploading": { ar: "يُرفع…", en: "Uploading…" },
  "dash.sections.audioShrunk": {
    ar: "صغّرنا الملف من {a} إلى {b} ميغابايت.",
    en: "Made smaller: from {a} MB to {b} MB.",
  },
  "dash.migrationSections": {
    ar: "لم يُحفظ: شغّل الملف docs/00-RUN-THIS.sql في Supabase أولاً.",
    en: "Not saved: run docs/00-RUN-THIS.sql in Supabase first.",
  },
  "dash.music.title": { ar: "موسيقى الموقع", en: "The site's music" },
  "dash.music.hint": {
    ar: "مقطعان mp3 يُسمعان في كل صفحات الموقع، إلا الأقسام التي لها موسيقى خاصة. يبدأ الصوت مع أول لمسة، وللزبون زر لإيقافه.",
    en: "Two mp3 tracks heard on every page, except sections with music of their own. Sound starts with the first tap, and customers can turn it off.",
  },
  "dash.music.intro": { ar: "المقطع الافتتاحي (قصير)", en: "Opening track (short)" },
  "dash.music.introHint": { ar: "يُعزف مرة واحدة عند فتح الموقع.", en: "Plays once as the site opens." },
  "dash.music.long": { ar: "الموسيقى الطويلة", en: "Long track" },
  "dash.music.longHint": { ar: "تبدأ بعد المقطع الافتتاحي وتتكرر طوال التصفح.", en: "Follows the opening track and repeats while they browse." },
  "dash.music.saved": { ar: "تم الحفظ", en: "Saved" },
  "dash.product.music": { ar: "موسيقى المنتج (اختياري)", en: "Product music (optional)" },
  "dash.product.musicHint": { ar: "ملف mp3 يُعزف عندما يفتح الزبون نافذة هذا المنتج.", en: "An mp3 that plays when a customer opens this product." },
  "dash.product.twoSizes": { ar: "قياسين: كبير وصغير", en: "Two sizes: large and small" },
  "dash.product.twoSizesHint": {
    ar: "الزبون يختار القياس لكل تصميم. المخزون واحد للقياسين.",
    en: "The customer picks the size of each design. Both sizes share one stock.",
  },
  "dash.product.smallEach": { ar: "سعر التصميم الواحد بالقياس الصغير", en: "Price of one design in the small size" },
  "dash.product.smallSame": { ar: "اتركه فارغاً ليبقى بنفس سعر الكبير.", en: "Leave it empty for the same price as the large one." },
  "dash.product.smallByCount": { ar: "السعر حسب العدد، فهو نفسه للقياسين.", en: "The price goes by the count, so both sizes cost the same." },
  "dash.product.sizesMigration": {
    ar: "حُفظ المنتج بدون القياسين: شغّل ملف docs/00-RUN-THIS.sql في Supabase ثم احفظ مرة أخرى.",
    en: "Saved without the two sizes: run docs/00-RUN-THIS.sql in Supabase, then save again.",
  },
  "dash.product.musicMigration": {
    ar: "تم حفظ المنتج بدون الموسيقى. شغّل الملف docs/00-RUN-THIS.sql في Supabase ثم احفظ مرة أخرى.",
    en: "The product saved without its music. Run docs/00-RUN-THIS.sql in Supabase, then save again.",
  },

  // Dashboard: notifications
  "dash.notifications": { ar: "الإشعارات", en: "Notifications" },
  "dash.notif.hint": {
    ar: "تظهر الرسالة في جرس الإشعارات عند كل من ترسلها إليه.",
    en: "The message appears in the bell of everyone you send it to.",
  },
  "dash.notif.new": { ar: "رسالة جديدة", en: "New message" },
  "dash.notif.preview": { ar: "هكذا تظهر للزبون", en: "What the customer sees" },
  "dash.notif.change": { ar: "تغيير الزبون", en: "Change customer" },
  "dash.notif.failed": { ar: "لم تُرسل. حاول مرة أخرى.", en: "Not sent. Try again." },
  "dash.notif.recall": { ar: "سحب", en: "Take back" },
  "dash.notif.recallConfirm": { ar: "تأكيد السحب", en: "Confirm" },
  "dash.notif.write": { ar: "إرسال رسالة", en: "Send a message" },
  "dash.notif.to": { ar: "إلى", en: "To" },
  "dash.notif.everyone": { ar: "كل الزبائن", en: "Everyone" },
  "dash.notif.one": { ar: "زبون محدد", en: "One customer" },
  "dash.notif.search": { ar: "ابحث بالاسم أو رقم الهاتف", en: "Search by name or phone" },
  "dash.notif.noMatch": { ar: "لا يوجد حساب بهذا الاسم أو الرقم.", en: "No account matches." },
  "dash.notif.titleAr": { ar: "العنوان (عربي)", en: "Title (Arabic)" },
  "dash.notif.titleEn": { ar: "العنوان (إنجليزي، اختياري)", en: "Title (English, optional)" },
  "dash.notif.bodyAr": { ar: "الرسالة (عربي)", en: "Message (Arabic)" },
  "dash.notif.bodyEn": { ar: "الرسالة (إنجليزي، اختياري)", en: "Message (English, optional)" },
  "dash.notif.link": { ar: "عند الضغط يفتح", en: "Tapping opens" },
  "dash.notif.linkNone": { ar: "لا شيء", en: "Nothing" },
  "dash.notif.linkNew": { ar: "المنتجات الجديدة", en: "New products" },
  "dash.notif.send": { ar: "إرسال", en: "Send" },
  "dash.notif.sendConfirm": { ar: "تأكيد الإرسال للجميع", en: "Confirm: send to everyone" },
  "dash.notif.sent": { ar: "أُرسلت", en: "Sent" },
  "dash.notif.phones": {
    ar: "تصل أيضاً كإشعار على الأجهزة التي فعّلت الإشعارات، وعددها الآن {n}.",
    en: "Also arrives as a notification on the devices that turned them on: {n} right now.",
  },
  "dash.notif.pushing": { ar: "تُرسل إلى الأجهزة… {n}. أبقِ الصفحة مفتوحة.", en: "Sending to devices… {n}. Keep this page open." },
  "dash.notif.pushed": { ar: "أُرسلت، ووصل إشعارها إلى {n} من الأجهزة.", en: "Sent, with a notification to {n} devices." },
  "dash.notif.pushStopped": {
    ar: "أُرسلت إلى جرس الموقع، لكن الإرسال إلى الأجهزة توقف عند {n}.",
    en: "It is in the site's bell, but sending to devices stopped at {n}.",
  },
  "dash.notif.pushResume": { ar: "أكمل الإرسال", en: "Carry on" },
  "dash.notif.history": { ar: "الرسائل المرسلة", en: "Sent messages" },
  "dash.notif.historyEmpty": { ar: "لم ترسل أي رسالة بعد.", en: "Nothing sent yet." },
  "dash.notif.needTitle": { ar: "اكتب عنوان الرسالة.", en: "Give the message a title." },
  "dash.notif.needTarget": { ar: "اختر الزبون.", en: "Choose the customer." },

  // Account page (/profile) and password fields
  "auth.showPassword": { ar: "إظهار كلمة المرور", en: "Show password" },
  "auth.hidePassword": { ar: "إخفاء كلمة المرور", en: "Hide password" },
  "profile.memberSince": { ar: "عضو منذ", en: "Member since" },
  "profile.settings": { ar: "الإعدادات", en: "Settings" },
  "profile.language": { ar: "اللغة", en: "Language" },
  "profile.appearance": { ar: "المظهر", en: "Appearance" },
  "profile.latestOrder": { ar: "آخر طلب", en: "Latest order" },
  "profile.active": { ar: "{n} قيد التنفيذ", en: "{n} in progress" },
  "profile.allOrders": { ar: "كل طلباتي", en: "All my orders" },
  "profile.saveFailed": {
    ar: "لم تُحفظ التغييرات. تأكد من اتصالك وحاول مرة أخرى.",
    en: "Your changes weren't saved. Check your connection and try again.",
  },

  // Misc
  currency: { ar: "د.ع", en: "IQD" },

  // 404 / error pages
  "notFound.title": { ar: "الصفحة غير موجودة", en: "Page not found" },
  "notFound.hint": {
    ar: "الرابط الذي فتحته غير صحيح أو تم نقل الصفحة.",
    en: "The link you followed is broken, or the page has moved.",
  },
  "notFound.home": { ar: "العودة للرئيسية", en: "Back to home" },
  "notFound.store": { ar: "تصفّح المتجر", en: "Browse the store" },
  "error.title": { ar: "حدث خطأ ما", en: "Something went wrong" },
  "error.hint": {
    ar: "واجهنا مشكلة غير متوقعة. حاول مرة أخرى، وإن استمرت المشكلة تواصل معنا.",
    en: "We hit an unexpected snag. Try again, and contact us if it keeps happening.",
  },
  "error.retry": { ar: "إعادة المحاولة", en: "Try again" },
  "error.digest": { ar: "رمز الخطأ", en: "Error reference" },
} as const;

export type DictKey = keyof typeof dict;

export function translate(key: DictKey, lang: Lang): string {
  return dict[key][lang];
}
