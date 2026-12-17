// ============================================================
//  js/rewards.js — bee platform
//  تحويل كوينز (عبر السيرفر). المكافآت والهدايا والمشتريات: js/auth.js · js/friends.js · js/store.js
// ============================================================

// ===== تحويل كوينز =====
function transferCoins() {
  const user        = auth.currentUser;
  const targetInput = document.getElementById('tr-user');
  const amountInput = document.getElementById('tr-amount');
  const transferBtn = document.querySelector("button[onclick^='transferCoins']");

  if (!targetInput || !amountInput) return;
  const target = targetInput.value.trim();
  const amount = parseInt(amountInput.value);

  if (!user || !target || isNaN(amount) || amount <= 0) { Toast.show('بيانات غير صحيحة', 'error'); return; }
  if (amount > currentCoins) { Toast.show('لا تملك هذا القدر من الكوينز!', 'error'); return; }
  if (amount > 10000) { Toast.show('الحد الأقصى للتحويل الواحد 10,000', 'error'); return; }
  if (target === currentUsername) { Toast.show('لا يمكنك التحويل لنفسك!', 'info'); return; }

  if (transferBtn) transferBtn.disabled = true;
  BeeWallet.call('transfer', { toUsername: target, amount }).then(r => {
    if (transferBtn) transferBtn.disabled = false;
    if (!r.ok) { Toast.show(r.error, 'error'); return; }
    Toast.show(`تم تحويل ${BeeWallet.fmt(amount)} إلى ${target} (يستلم ${BeeWallet.fmt(r.net)} بعد ضريبة 5%)`, 'gold');
    Sounds.play('coins'); Haptic.success();
    targetInput.value = '';
    amountInput.value = '';
  });
}
