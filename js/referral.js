// ============================================================
//  js/referral.js — bee platform
//  نظام الإحالة — كود خاص لكل مستخدم
// ============================================================

const REFERRAL_BONUS_INVITER = 1000; // كوينز للمحيل (الأرقام الفعلية في wallet-config.js)
const REFERRAL_BONUS_INVITED = 500;  // كوينز للمدعو

// ===== توليد كود الإحالة =====
function generateReferralCode(uid) {
  // كود مبني على الـUID — ٦ أحرف كبيرة وأرقام
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'BEE';
  for (let i = 0; i < 4; i++) {
    const hash = uid.charCodeAt(i * 2 % uid.length) + uid.charCodeAt((i * 3 + 1) % uid.length);
    code += chars[hash % chars.length];
  }
  return code;
}

// ===== عرض صفحة الإحالة =====
function openReferral() {
  const user = auth.currentUser; if (!user) return;
  const body = beeSheet.open('نظام الإحالة', '<div class="sh-load">جارٍ التحميل…</div>', { tall: true });
  const myCode = generateReferralCode(user.uid);
  const fmt = n => Number(n || 0).toLocaleString('en-US');

  db.ref('referrals/' + user.uid).once('value', snap => {
    const data = snap.val() || {};
    const invited = Array.isArray(data.invited) ? data.invited : Object.values(data.invited || {});
    const earned = data.totalEarned || 0;

    body.innerHTML =
      '<div class="rf-code"><small>كود الإحالة الخاص بك</small><b dir="ltr">' + myCode + '</b>' +
        '<div class="rf-btns"><button class="ep-save sm" onclick="copyReferralCode(\'' + myCode + '\')">نسخ الكود</button>' +
        '<button class="ep-btn" onclick="shareReferral(\'' + myCode + '\')">مشاركة</button></div></div>' +

      '<div class="sh-big" style="margin-top:12px"><div><b>' + fmt(invited.length) + '</b><small>مدعو</small></div><div><b>' + fmt(earned) + '</b><small>كوينز مكتسبة</small></div><div><b>' + fmt(REFERRAL_BONUS_INVITER) + '</b><small>لكل دعوة</small></div></div>' +

      '<div class="sh-t">كيف تعمل؟</div><div class="sh-grp">' +
        '<div class="rf-step"><i>1</i><span>شارك كودك مع أصدقائك</span></div>' +
        '<div class="rf-step"><i>2</i><span>يدخلون الكود خلال 7 أيام من إنشاء حسابهم</span></div>' +
        '<div class="rf-step"><i>3</i><span>تحصل على ' + fmt(REFERRAL_BONUS_INVITER) + ' كوينز ويحصلون على ' + fmt(REFERRAL_BONUS_INVITED) + '</span></div></div>' +

      (invited.length ? '<div class="sh-t">آخر من دعيتهم</div><div class="sh-grp">' +
        invited.slice(-5).reverse().map(inv => '<div class="sh-rec"><span>' + escapeHTML(inv.username || 'مستخدم') + '</span><b class="win" dir="ltr">+' + fmt(REFERRAL_BONUS_INVITER) + '</b></div>').join('') + '</div>' : '') +

      (!data.usedCode
        ? '<div class="sh-t">هل دعاك أحد؟</div><div class="pf-bioedit" style="margin:0"><input type="text" id="ref-code-input" placeholder="BEE0000" dir="ltr" style="text-transform:uppercase;letter-spacing:2px;text-align:center"><button onclick="useReferralCode()">تطبيق</button></div>'
        : '<div class="ep-note" style="margin-top:16px">استخدمت كود إحالة من قبل</div>');
  });
}

// ===== نسخ الكود =====
function copyReferralCode(code) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(() => {
      if (typeof showToast === 'function') showToast(' تم نسخ الكود: ' + code);
    });
  } else {
    const el = document.createElement('input');
    el.value = code; document.body.appendChild(el);
    el.select(); document.execCommand('copy');
    document.body.removeChild(el);
    if (typeof showToast === 'function') showToast(' تم نسخ الكود: ' + code);
  }
}

// ===== مشاركة الكود =====
function shareReferral(code) {
  const text = ` انضم إلى منصة bee للألعاب!\nاستخدم كود الإحالة: ${code}\nوحصلنا على مكافأة مجانية `;
  if (navigator.share) {
    navigator.share({ title: 'bee ', text });
  } else {
    copyReferralCode(code);
    Toast.show(' تم نسخ رابط المشاركة', 'success');
  }
}

// ===== استخدام كود الإحالة =====
function useReferralCode() {
  const user = auth.currentUser; if (!user) return;
  const input = document.getElementById('ref-code-input');
  const code  = (input?.value || '').trim().toUpperCase();

  if (!code || code.length < 7) { Toast.show('كود غير صحيح', 'error'); return; }
  if (!code.startsWith('BEE')) { Toast.show('كود غير صحيح — يجب أن يبدأ بـ BEE', 'error'); return; }

  const myCode = generateReferralCode(user.uid);
  if (code === myCode) { Toast.show('لا يمكنك استخدام كودك الخاص! ', 'error'); return; }

  // السيرفر يتحقق من الكود وعمر الحساب وأنه لم يُستخدم قبلًا، ثم يصرف المكافأتين
  BeeWallet.call('referral', { code }).then(r => {
    if (!r.ok) { Toast.show(r.error, 'error'); return; }
    if (typeof sendNotification === 'function')
      sendNotification(user.uid, 'system', ' مكافأة إحالة!', `حصلت على ${r.bonus}  مكافأة ترحيب!`);
    Toast.show(` تم! حصلت على ${r.bonus}  مكافأة ترحيب!`, 'gold'); Sounds.play('coins'); Haptic.success();
    openReferral();
  });
}

// ===== تطبيق كود إحالة عند التسجيل =====
function applyReferralOnRegister(newUid, newUsername, referralCode) {
  if (!referralCode) return;
  BeeWallet.call('referral', { code: referralCode.toUpperCase().trim() }).then(r => {
    if (r.ok) Toast.show(` حصلت على ${r.bonus}  مكافأة ترحيب!`, 'gold');
  });
}
