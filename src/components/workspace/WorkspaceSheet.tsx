import React, { useState } from 'react';
import { Briefcase, Check, Edit3, Home, Plus, Sparkles, Store, Trash2, X } from 'lucide-react';
import { getCopy } from '@/config/i18n';
import { useApp } from '@/context/AppContext';
import { formatMoney } from '@/lib/money';
import { BottomSheet, HelpHint, InlineHint } from '@/components/ui/Primitives';
import type { WorkspaceKind, WorkspaceProfile } from '@/types/database';

export function getWorkspaceIcon(kind: WorkspaceKind) {
  switch (kind) {
    case 'business':
      return Store;
    case 'office':
      return Briefcase;
    case 'other':
      return Sparkles;
    default:
      return Home;
  }
}

const WORKSPACE_TEMPLATES: Array<{
  kind: WorkspaceKind;
  nameEn: string;
  nameBn: string;
  descEn: string;
  descBn: string;
}> = [
  {
    kind: 'personal',
    nameEn: 'Personal / Family',
    nameBn: 'ব্যক্তিগত / সংসার',
    descEn: 'Daily bazar, rent, bills & home cash',
    descBn: 'দৈনন্দিন বাজার, ভাড়া, বিল ও পারিবারিক খরচ',
  },
  {
    kind: 'business',
    nameEn: 'Business / Online Shop',
    nameBn: 'ব্যবসা / অনলাইন শপ',
    descEn: 'Stock, delivery, ads, sales & customer dues',
    descBn: 'পণ্য ক্রয়, কুরিয়ার, বিজ্ঞাপন, বিক্রি ও বাকি',
  },
  {
    kind: 'office',
    nameEn: 'Office / Corporate',
    nameBn: 'অফিস / কর্পোরেট',
    descEn: 'Conveyance, lunch, client bills & reimbursements',
    descBn: 'যাতায়াত, লাঞ্চ, মিটিং ও অফিস বিল হিসাব',
  },
  {
    kind: 'other',
    nameEn: 'Other / Project',
    nameBn: 'অন্যান্য / প্রজেক্ট',
    descEn: 'Travel, event, freelancing or side fund',
    descBn: 'ভ্রমণ, অনুষ্ঠান, ফ্রিল্যান্সিং বা আলাদা ফান্ড',
  },
];

export function WorkspaceSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    language,
    workspaces,
    activeWorkspace,
    workspaceBalances,
    hideBalances,
    switchWorkspace,
    createWorkspace,
    updateWorkspace,
    deleteWorkspace,
    showToast,
  } = useApp();
  const t = getCopy(language);

  const [addOpen, setAddOpen] = useState(false);
  const [selectedKind, setSelectedKind] = useState<WorkspaceKind>('business');
  const [newName, setNewName] = useState('');
  const [editingWs, setEditingWs] = useState<WorkspaceProfile | null>(null);
  const [editName, setEditName] = useState('');

  const startAdd = (kind: WorkspaceKind = 'business') => {
    setAddOpen(true);
    setEditingWs(null);
    setSelectedKind(kind);
    const tpl = WORKSPACE_TEMPLATES.find((x) => x.kind === kind);
    setNewName(tpl ? (language === 'bn' ? tpl.nameBn.split(' / ')[0] : tpl.nameEn.split(' / ')[0]) : '');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createWorkspace({ name: newName.trim(), kind: selectedKind });
    setAddOpen(false);
    setNewName('');
    showToast(
      language === 'bn'
        ? `"${newName.trim()}" প্রোফাইল চালু হয়েছে!`
        : `Switched to "${newName.trim()}" profile!`
    );
    onClose();
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWs || !editName.trim()) return;
    await updateWorkspace(editingWs.id, { name: editName.trim() });
    setEditingWs(null);
    showToast(t.common.updatedToast);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.workspaces.sheetTitle}
      headerRight={<HelpHint helpKey="workspaces" lang={language} />}
    >
      <div className="space-y-4">
        <InlineHint>{t.workspaces.sheetHint}</InlineHint>

        {/* Existing Profiles List */}
        <div className="space-y-2.5">
          {workspaces.map((ws) => {
            const Icon = getWorkspaceIcon(ws.kind);
            const active = ws.id === activeWorkspace.id;
            const bal = workspaceBalances.get(ws.id) ?? 0;

            return (
              <div
                key={ws.id}
                className={`rounded-[24px] border p-4 transition ${
                  active
                    ? 'card-finish-obsidian border-white/15 text-white'
                    : 'border-[#111111]/10 bg-white text-[#111111]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await switchWorkspace(ws.id);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                        active ? 'bg-[#FF4D1C] text-white' : 'bg-[#EFEFE9] text-[#111111]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[16px] font-extrabold">{ws.name}</p>
                        {active && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-[#FF7B54]">
                            <Check className="h-3 w-3" />
                            {t.workspaces.activeBadge}
                          </span>
                        )}
                      </div>
                      <p
                        className={`tabular-nums text-[13px] font-semibold ${
                          active ? 'text-white/65' : 'text-[#7C7C78]'
                        }`}
                      >
                        {hideBalances ? '৳••••' : formatMoney(bal, { showDecimals: 'nonzero' })}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWs(ws);
                        setEditName(ws.name);
                        setAddOpen(false);
                      }}
                      aria-label={t.common.edit}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                        active
                          ? 'bg-white/10 text-white/80 hover:bg-white/20'
                          : 'bg-[#EFEFE9] text-[#555552] hover:text-[#111111]'
                      }`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {workspaces.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(t.workspaces.deleteConfirm)) return;
                          await deleteWorkspace(ws.id);
                          showToast(t.common.deletedToast);
                        }}
                        aria-label={t.common.delete}
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                          active
                            ? 'bg-white/10 text-white/75 hover:bg-[#FF4D1C] hover:text-white'
                            : 'bg-[#EFEFE9] text-[#8E8E8A] hover:bg-[#FF4D1C]/12 hover:text-[#FF4D1C]'
                        }`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Rename Form */}
        {editingWs && (
          <form
            onSubmit={handleSaveRename}
            className="space-y-3 rounded-[24px] border border-[#111111]/15 bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-[#111111]">
                {t.workspaces.renameTitle}
              </span>
              <button
                type="button"
                onClick={() => setEditingWs(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFE9]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="min-h-[46px] flex-1 rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/60 px-3.5 text-[15px] font-semibold outline-none focus:border-[#111111] focus:bg-white"
              />
              <button
                type="submit"
                className="min-h-[46px] rounded-2xl bg-[#111111] px-5 text-[14px] font-bold text-white"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        )}

        {/* Create New Profile Form */}
        {!addOpen ? (
          <button
            type="button"
            onClick={() => startAdd('business')}
            className="liquid-glass-signal flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-white transition active:scale-[0.98]"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
            {t.workspaces.addBtn}
          </button>
        ) : (
          <form
            onSubmit={handleCreate}
            className="space-y-3.5 rounded-[26px] border border-[#FF4D1C]/25 bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-extrabold text-[#111111]">
                {t.workspaces.createTitle}
              </span>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFEFE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {WORKSPACE_TEMPLATES.map((tpl) => {
                const Icon = getWorkspaceIcon(tpl.kind);
                const active = selectedKind === tpl.kind;
                return (
                  <button
                    key={tpl.kind}
                    type="button"
                    onClick={() => {
                      setSelectedKind(tpl.kind);
                      setNewName(
                        language === 'bn'
                          ? tpl.nameBn.split(' / ')[0]
                          : tpl.nameEn.split(' / ')[0]
                      );
                    }}
                    className={`flex flex-col items-start rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                      active
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#111111]/10 bg-[#EFEFE9]/70 text-[#111111]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#FF4D1C]' : 'text-[#555552]'}`} />
                    <span className="mt-1.5 text-[13px] font-bold">
                      {language === 'bn' ? tpl.nameBn : tpl.nameEn}
                    </span>
                    <span
                      className={`mt-0.5 text-[11px] leading-snug ${
                        active ? 'text-white/65' : 'text-[#7C7C78]'
                      }`}
                    >
                      {language === 'bn' ? tpl.descBn : tpl.descEn}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-semibold text-[#111111]">
                {t.workspaces.nameLabel}
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.workspaces.namePlaceholder}
                className="min-h-[48px] w-full rounded-2xl border border-[#111111]/12 bg-[#EFEFE9]/50 px-3.5 text-[15px] font-semibold outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={!newName.trim()}
              className="liquid-glass-dark flex min-h-[48px] w-full items-center justify-center rounded-full text-[15px] font-bold text-white disabled:opacity-45"
            >
              {t.workspaces.createSaveBtn}
            </button>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}
