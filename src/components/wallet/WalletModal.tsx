import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { BUILTIN_WALLET_TYPES, getCopy, getWalletTypeLabel } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { getWalletIcon } from '@/lib/icons';
import { roundMoney } from '@/lib/money';
import { BottomSheet } from '@/components/ui/Primitives';
import type { BuiltInWalletType, CardStyle, WalletType, WalletWithBalance } from '@/types/database';

const WALLET_TYPES: readonly BuiltInWalletType[] = BUILTIN_WALLET_TYPES;
const CARD_STYLES: CardStyle[] = ['obsidian', 'charcoal', 'stone', 'ember', 'slate'];

export function WalletModal({
  open,
  onClose,
  editingWallet,
}: {
  open: boolean;
  onClose: () => void;
  editingWallet?: WalletWithBalance | null;
}) {
  const { language, activeWorkspace, wallets, createWallet, updateWallet, deleteWallet, showToast } =
    useApp();
  const t = getCopy(language);

  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('cash');
  const [isCustomType, setIsCustomType] = useState(false);
  const [customTypeInput, setCustomTypeInput] = useState('');
  const [cardStyle, setCardStyle] = useState<CardStyle>('obsidian');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [last4, setLast4] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const savedCustomTypes = useMemo(() => {
    const seen = new Set<string>(WALLET_TYPES);
    const list: string[] = [];
    for (const w of wallets) {
      const trimmed = String(w.type || '').trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(trimmed);
      }
    }
    return list;
  }, [wallets]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingWallet) {
      const rawType = String(editingWallet.type || 'cash').trim();
      const lowerType = rawType.toLowerCase();
      const isBuiltIn = (WALLET_TYPES as readonly string[]).includes(lowerType);
      setName(editingWallet.name);
      setType(isBuiltIn ? (lowerType as BuiltInWalletType) : rawType);
      setIsCustomType(!isBuiltIn);
      setCustomTypeInput(isBuiltIn ? '' : rawType);
      setCardStyle(editingWallet.card_style);
      setOpeningBalance(String(editingWallet.opening_balance));
      setLast4(editingWallet.last4 || '');
    } else {
      setName('');
      setType('cash');
      setIsCustomType(false);
      setCustomTypeInput('');
      setCardStyle('obsidian');
      setOpeningBalance('0');
      setLast4('');
    }
  }, [open, editingWallet]);

  const effectiveType = useMemo(() => {
    if (!isCustomType) return String(type || 'cash').trim();
    const trimmed = customTypeInput.trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    return (WALLET_TYPES as readonly string[]).includes(lower) ? lower : trimmed.slice(0, 40);
  }, [isCustomType, customTypeInput, type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg(language === 'bn' ? 'ওয়ালেটের নাম লিখুন।' : 'Enter a wallet name.');
      return;
    }
    if (!effectiveType) {
      setErrorMsg(t.cards.customTypeRequired);
      return;
    }
    const parsedBal = Number(openingBalance);
    const safeBal = Number.isFinite(parsedBal) ? roundMoney(parsedBal) : 0;

    setSubmitting(true);
    try {
      if (editingWallet) {
        await updateWallet(editingWallet.id, {
          name: name.trim(),
          type: effectiveType,
          card_style: cardStyle,
          opening_balance: safeBal,
          last4: last4.trim() || null,
        });
        showToast(t.common.updatedToast);
      } else {
        await createWallet({
          name: name.trim(),
          type: effectiveType,
          card_style: cardStyle,
          opening_balance: safeBal,
          last4: last4.trim() || undefined,
        });
        showToast(t.common.savedToast);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingWallet) return;
    if (!window.confirm(t.cards.deleteCardConfirm)) return;
    setSubmitting(true);
    try {
      await deleteWallet(editingWallet.id);
      showToast(t.common.deletedToast);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const previewType = effectiveType || (isCustomType ? t.cards.customTypeBtn : 'cash');
  const PreviewIcon = getWalletIcon(previewType);
  const isLightCard = cardStyle === 'stone';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingWallet ? t.cards.editTitle : t.cards.createTitle}
    >
      <div
        className={`card-finish-${cardStyle} mb-5 flex h-[112px] flex-col justify-between rounded-[24px] p-4 ${
          isLightCard ? 'text-[#111111]' : 'text-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                isLightCard ? 'bg-[#111111]/8' : 'bg-white/12'
              }`}
            >
              <PreviewIcon className="h-4 w-4" />
            </span>
            <span className="text-[16px] font-bold">
              {name.trim() || (language === 'bn' ? 'নতুন ওয়ালেট' : 'New Wallet')}
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isLightCard ? 'bg-[#111111]/8 text-[#4E4E4A]' : 'bg-white/12 text-white/80'
            }`}
          >
            {activeWorkspace.name}
          </span>
        </div>
        <div className="flex items-end justify-between">
          <span className={`text-[13px] ${isLightCard ? 'text-[#6C6C68]' : 'text-white/60'}`}>
            {getWalletTypeLabel(previewType, language)} {last4 ? `···· ${last4.slice(-4)}` : ''}
          </span>
          <div className="flex -space-x-1.5">
            <span className="h-4 w-4 rounded-[4px] bg-[#FF4D1C]" />
            <span
              className={`h-4 w-4 rounded-full ${isLightCard ? 'bg-[#111111]' : 'bg-white/90'}`}
            />
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
            {t.cards.walletName}
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.cards.walletNamePlaceholder}
            className="min-h-[50px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[16px] text-[#111111] outline-none focus:border-[#111111]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
            {t.cards.walletType}
          </label>
          <div className="flex flex-wrap gap-2">
            {WALLET_TYPES.map((wt) => {
              const Icon = getWalletIcon(wt);
              const active = !isCustomType && type === wt;
              return (
                <button
                  key={wt}
                  type="button"
                  onClick={() => {
                    setIsCustomType(false);
                    setType(wt);
                  }}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-2xl px-3.5 text-[14px] font-semibold transition active:scale-95 ${
                    active ? 'bg-[#111111] text-white' : 'bg-[#EFEFE9] text-[#2C2C2A]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#FF4D1C]' : 'text-[#6C6C68]'}`} />
                  {t.cards.types[wt]}
                </button>
              );
            })}

            {savedCustomTypes.map((ct) => {
              const Icon = getWalletIcon(ct);
              const active = !isCustomType && type.toLowerCase() === ct.toLowerCase();
              return (
                <button
                  key={`saved-${ct}`}
                  type="button"
                  onClick={() => {
                    setIsCustomType(false);
                    setType(ct);
                  }}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-2xl px-3.5 text-[14px] font-semibold transition active:scale-95 ${
                    active ? 'bg-[#111111] text-white' : 'bg-[#EFEFE9] text-[#2C2C2A]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#FF4D1C]' : 'text-[#6C6C68]'}`} />
                  {ct}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setIsCustomType(true)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-3.5 text-[14px] font-semibold transition active:scale-95 ${
                isCustomType
                  ? 'bg-[#111111] text-white'
                  : 'border border-dashed border-[#111111]/25 bg-white text-[#111111] hover:border-[#FF4D1C]/60'
              }`}
            >
              <Plus className="h-4 w-4 text-[#FF4D1C]" />
              {t.cards.customTypeBtn}
            </button>
          </div>

          {isCustomType && (
            <div className="mt-2.5 space-y-2.5 rounded-2xl border border-[#111111]/10 bg-[#EFEFE9]/75 p-3.5">
              <label className="block text-[12.5px] font-bold text-[#555552]">
                {t.cards.customTypeLabel}
              </label>
              <input
                type="text"
                maxLength={40}
                value={customTypeInput}
                onChange={(e) => setCustomTypeInput(e.target.value)}
                placeholder={t.cards.customTypePlaceholder}
                autoFocus
                className="min-h-[46px] w-full rounded-xl border border-[#111111]/12 bg-white px-3.5 text-[15px] font-semibold text-[#111111] outline-none focus:border-[#111111]"
              />
              <div className="flex flex-wrap gap-1.5">
                {t.cards.customTypeSuggestions.map((sug) => {
                  const chosen = customTypeInput.trim().toLowerCase() === sug.toLowerCase();
                  return (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setCustomTypeInput(sug)}
                      className={`min-h-[32px] rounded-full px-3 text-[12.5px] font-semibold transition active:scale-95 ${
                        chosen
                          ? 'bg-[#FF4D1C] text-white'
                          : 'bg-white text-[#4E4E4A] hover:bg-[#111111]/6 hover:text-[#111111]'
                      }`}
                    >
                      {sug}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
              {t.cards.openingBalance}
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="tabular-nums min-h-[48px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[16px] font-bold text-[#111111] outline-none focus:border-[#111111]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
              {t.cards.last4}
            </label>
            <input
              type="text"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
              placeholder="1609"
              className="tabular-nums min-h-[48px] w-full rounded-2xl border border-[#111111]/12 bg-white px-4 text-[16px] text-[#111111] outline-none focus:border-[#111111]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[14px] font-semibold text-[#111111]">
            {t.cards.cardFinish}
          </label>
          <div className="flex flex-wrap gap-2">
            {CARD_STYLES.map((st) => {
              const active = cardStyle === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setCardStyle(st)}
                  className={`flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition ${
                    active
                      ? 'border-[#FF4D1C] bg-[#111111] text-white'
                      : 'border-[#111111]/12 bg-white text-[#2C2C2A]'
                  }`}
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full border border-white/40 ${
                      st === 'obsidian'
                        ? 'bg-[#111111]'
                        : st === 'charcoal'
                          ? 'bg-[#323236]'
                          : st === 'stone'
                            ? 'bg-[#E7E6DF]'
                            : st === 'ember'
                              ? 'bg-[#FF4D1C]'
                              : 'bg-[#2C3440]'
                    }`}
                  />
                  {t.cards.styles[st]}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl bg-[#FF4D1C]/12 px-4 py-3 text-[14px] font-medium text-[#B82C06]">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-2.5 pt-1">
          {editingWallet && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={submitting}
              className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C]/12 px-5 text-[15px] font-bold text-[#C73008] transition active:scale-95"
            >
              <Trash2 className="h-4 w-4" />
              {t.common.delete}
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="liquid-glass-dark flex min-h-[54px] flex-1 items-center justify-center rounded-full text-[16px] font-bold text-white transition active:scale-[0.98] disabled:opacity-50"
          >
            {submitting
              ? t.entry.saving
              : editingWallet
                ? t.cards.updateCard
                : t.cards.saveCard}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
