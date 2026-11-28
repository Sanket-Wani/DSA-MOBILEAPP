import { Check, MessageSquare, Pencil, Plus, Trash2, Upload, Eye } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import {
  commissionFilePath,
  createCommission,
  createPayment,
  createRecipient,
  deleteCommission,
  deleteCommissionFile,
  deletePayment,
  listCommissions,
  listRecipients,
  updateCommission,
  updatePayment,
  uploadCommissionFile,
  type Commission,
  type CommissionPatch,
  type CommissionPayment,
  type PaymentPatch,
  type ReceivingAccount,
  type Recipient,
} from '@/api/remarks';
import { toAppError } from '@/api/errors';
import { AlertBar, DateField, SelectField, SIZE, TextField } from '@/design/compact';
import { Text } from '@/design/components';
import { theme } from '@/design/theme';
import { downloadAndShareFile, sharedTypeOf } from '@/lib/pdf';
import { formatDate } from '@/lib/format';
import { pickCommissionFile } from '@/lib/upload';

import {
  COMMISSION_GST_RATE,
  DEFAULT_PAYMENT_ROWS,
  PAYMENT_MODES,
  SECTION_LABEL,
  TDS_SECTION_RATES,
  computeCommission,
  type TdsSection,
} from './commission';
import { bankLabel, inr } from './logic';

type PaidToDraft = { name: string; pan: string; gst: string };

/** The web's "Sub Commission" card: entries with Paid To, Commission %, Payable and Paid. */
export function SubCommission({
  invoiceId,
  totalValue,
  tdsRate,
  banks,
}: {
  invoiceId: string;
  totalValue: number;
  tdsRate: number;
  banks: ReceivingAccount[];
}) {
  const commissions = useQuery({
    queryKey: ['commissions', invoiceId],
    queryFn: () => listCommissions(invoiceId),
    gcTime: 0,
  });
  const recipients = useQuery({
    queryKey: ['commission-recipients'],
    queryFn: () => listRecipients(),
    gcTime: 0,
  });
  const failed = commissions.error ?? recipients.error;

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Sub Commission
      </Text>
      {failed ? <AlertBar tone="danger" message="Failed to load sub-commission." /> : null}
      {commissions.data && recipients.data ? (
        <SubCommissionBody
          key={invoiceId}
          invoiceId={invoiceId}
          totalValue={totalValue}
          tdsRate={tdsRate}
          banks={banks}
          initialRows={commissions.data}
          initialRecipients={recipients.data}
        />
      ) : null}
    </View>
  );
}

function SubCommissionBody({
  invoiceId,
  totalValue,
  tdsRate,
  banks,
  initialRows,
  initialRecipients,
}: {
  invoiceId: string;
  totalValue: number;
  tdsRate: number;
  banks: ReceivingAccount[];
  initialRows: Commission[];
  initialRecipients: Recipient[];
}) {
  const [rows, setRows] = useState<Commission[]>(initialRows);
  const [recipients, setRecipients] = useState<Recipient[]>(initialRecipients);
  const [error, setError] = useState<string | null>(null);
  const ensured = useRef<Set<number>>(new Set());

  const replace = (c: Commission) => setRows((prev) => prev.map((r) => (r.id === c.id ? c : r)));
  const setPayments = (id: number, fn: (list: CommissionPayment[]) => CommissionPayment[]) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, payments: fn(r.payments) } : r)));

  const addPayment = async (commissionId: number) => {
    try {
      const payment = await createPayment(commissionId);
      setPayments(commissionId, (list) =>
        list.some((p) => p.id === payment.id) ? list : [...list, payment],
      );
    } catch (e) {
      setError(toAppError(e).message || 'Failed to add payment entry.');
    }
  };

  // Every commission shows at least DEFAULT_PAYMENT_ROWS payment entries (no manual add).
  const ensurePayments = async (commissionId: number, have: number) => {
    if (ensured.current.has(commissionId)) return;
    ensured.current.add(commissionId);
    for (let i = have; i < DEFAULT_PAYMENT_ROWS; i++) await addPayment(commissionId);
  };

  useEffect(() => {
    initialRows.forEach((c) => void ensurePayments(c.id, c.payments.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = async (id: number, patch: CommissionPatch) => {
    try {
      replace(await updateCommission(id, patch));
      setError(null);
    } catch (e) {
      setError(toAppError(e).message || 'Failed to save.');
    }
  };

  const patchPayment = async (commissionId: number, paymentId: number, patch: PaymentPatch) => {
    try {
      const p = await updatePayment(paymentId, patch);
      setPayments(commissionId, (list) => list.map((x) => (x.id === paymentId ? p : x)));
      setError(null);
    } catch (e) {
      setError(toAppError(e).message || 'Failed to save payment.');
    }
  };

  const removePayment = (commissionId: number, paymentId: number) =>
    Alert.alert('Delete payment entry', 'Delete this payment entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deletePayment(paymentId);
              setPayments(commissionId, (list) => list.filter((p) => p.id !== paymentId));
            } catch (e) {
              setError(toAppError(e).message || 'Failed to delete payment.');
            }
          })();
        },
      },
    ]);

  const addRow = async () => {
    try {
      const c = await createCommission(invoiceId);
      setRows((prev) => [...prev, c]);
      void ensurePayments(c.id, c.payments.length);
    } catch (e) {
      setError(toAppError(e).message || 'Failed to add entry.');
    }
  };

  const removeRow = (id: number) =>
    Alert.alert('Delete commission', 'Delete this commission entry (and its uploaded invoice)?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteCommission(id);
              setRows((prev) => prev.filter((r) => r.id !== id));
            } catch (e) {
              setError(toAppError(e).message || 'Failed to delete.');
            }
          })();
        },
      },
    ]);

  const upload = async (id: number) => {
    const picked = await pickCommissionFile();
    if (!picked) return;
    if (!picked.ok) {
      setError(picked.message);
      return;
    }
    try {
      replace(await uploadCommissionFile(id, picked.part));
      setError(null);
    } catch (e) {
      setError(toAppError(e).message || 'Upload failed.');
    }
  };

  const removeFile = async (id: number) => {
    try {
      replace(await deleteCommissionFile(id));
    } catch (e) {
      setError(toAppError(e).message || 'Failed to delete file.');
    }
  };

  const viewFile = async (c: Commission) => {
    const name = c.file_name ?? `commission-${c.id}`;
    const result = await downloadAndShareFile(
      commissionFilePath(c.id),
      name.replace(/\.[a-z]+$/i, ''),
      sharedTypeOf(name),
    );
    if (!result.ok) setError(result.message);
  };

  const saveRecipient = async (body: { name: string; pan: string; gst_no: string }) => {
    const r = await createRecipient(body);
    setRecipients((prev) => [...prev, r].sort((a, b) => a.name.localeCompare(b.name)));
    return r;
  };

  return (
    <>
      {error ? <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} /> : null}
      {rows.length === 0 ? (
        <Text style={styles.empty}>No sub-commission entries yet. Use “Add Commission” below.</Text>
      ) : null}
      {rows.map((r) => (
        <CommissionCard
          key={r.id}
          commission={r}
          recipients={recipients}
          banks={banks}
          totalValue={totalValue}
          tdsRate={tdsRate}
          onUpdate={(patch) => update(r.id, patch)}
          onRemove={() => removeRow(r.id)}
          onUpload={() => void upload(r.id)}
          onDeleteFile={() => void removeFile(r.id)}
          onViewFile={() => void viewFile(r)}
          onPayment={(pid, patch) => patchPayment(r.id, pid, patch)}
          onRemovePayment={(pid) => removePayment(r.id, pid)}
          onSaveRecipient={saveRecipient}
        />
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add Commission"
        onPress={() => void addRow()}
        style={styles.add}
      >
        <Plus size={13} color="#334155" />
        <Text style={styles.addText}>Add Commission</Text>
      </Pressable>
    </>
  );
}

function CommissionCard({
  commission: r,
  recipients,
  banks,
  totalValue,
  tdsRate,
  onUpdate,
  onRemove,
  onUpload,
  onDeleteFile,
  onViewFile,
  onPayment,
  onRemovePayment,
  onSaveRecipient,
}: {
  commission: Commission;
  recipients: Recipient[];
  banks: ReceivingAccount[];
  totalValue: number;
  tdsRate: number;
  onUpdate: (patch: CommissionPatch) => Promise<void>;
  onRemove: () => void;
  onUpload: () => void;
  onDeleteFile: () => void;
  onViewFile: () => void;
  onPayment: (paymentId: number, patch: PaymentPatch) => Promise<void>;
  onRemovePayment: (paymentId: number) => void;
  onSaveRecipient: (b: { name: string; pan: string; gst_no: string }) => Promise<Recipient>;
}) {
  // Drafts while typing; null means "show what the server has". A linked recipient fills Name,
  // PAN and GST from the server; a half-typed new recipient is never replaced by a save.
  const [pctDraft, setPctDraft] = useState<string | null>(null);
  const pct = pctDraft ?? String(r.commission_pct);
  const [paidToDraft, setPaidToDraft] = useState<PaidToDraft | null>(null);
  const paidTo: PaidToDraft = paidToDraft ?? {
    name: r.paid_to_name,
    pan: r.paid_to_pan,
    gst: r.paid_to_gst,
  };
  const setPaidTo = (fn: (p: PaidToDraft) => PaidToDraft) => setPaidToDraft(fn(paidTo));
  const [hint, setHint] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [payAmt, setPayAmt] = useState<Record<number, string>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const picking = useRef(false);

  const findRecipient = (name: string) => {
    const n = name.trim().toLowerCase();
    return n ? recipients.find((x) => x.name.toLowerCase() === n) : undefined;
  };
  const match = findRecipient(paidTo.name);
  const shownPan = match ? match.pan : paidTo.pan;
  const shownGst = match ? match.gst_no : paidTo.gst;

  // Runs when focus leaves the Paid To fields: link an existing recipient or save a new one.
  const commitPaidTo = async () => {
    const clean = paidTo.name.trim();
    setHint('');
    if (!clean) {
      if (r.recipient_id) await onUpdate({ recipient_id: null });
      return;
    }
    if (match) {
      if (r.recipient_id !== match.id) await onUpdate({ recipient_id: match.id });
      setPaidToDraft(null);
      return;
    }
    if (r.recipient_id) await onUpdate({ recipient_id: null });
    if (!shownPan.trim()) {
      setHint('Enter PAN to save this new recipient');
      return;
    }
    try {
      const created = await onSaveRecipient({ name: clean, pan: shownPan, gst_no: shownGst });
      await onUpdate({ recipient_id: created.id });
      setPaidToDraft(null);
    } catch (e) {
      setHint(toAppError(e).message || 'Could not save recipient');
    }
  };

  // Focus is "inside" while any Paid To input has it; leaving all of them commits.
  const inside = useRef(0);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusIn = () => {
    inside.current += 1;
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
  };
  const focusOut = () => {
    inside.current = Math.max(0, inside.current - 1);
    leaveTimer.current = setTimeout(() => {
      if (inside.current === 0 && !picking.current) {
        setMenuOpen(false);
        void commitPaidTo();
        if (match) setEditingName(false);
      }
    }, 150);
  };
  useEffect(
    () => () => {
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    },
    [],
  );

  const pick = (rec: Recipient) => {
    setPaidToDraft(null);
    setHint('');
    setEditingName(false);
    setMenuOpen(false);
    picking.current = false;
    if (r.recipient_id !== rec.id) void onUpdate({ recipient_id: rec.id });
  };

  const options = (() => {
    const q = paidTo.name.trim().toLowerCase();
    return q && !match ? recipients.filter((x) => x.name.toLowerCase().includes(q)) : recipients;
  })();

  const c = computeCommission(
    totalValue,
    tdsRate,
    Number(pct) || 0,
    r.include_tds,
    r.tds_section,
    !!r.paid_to_gst,
  );
  const netPaid = r.payments.reduce((sum, p) => sum + (Number(payAmt[p.id] ?? p.amount) || 0), 0);

  return (
    <View style={styles.entry}>
      <View style={styles.entryHead}>
        <Text style={styles.sectionLabel}>Invoice</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete entry"
          onPress={onRemove}
          hitSlop={10}
          style={styles.iconBtn}
        >
          <Trash2 size={14} color="#b91c1c" />
        </Pressable>
      </View>
      {r.file_name ? (
        <View style={styles.fileRow}>
          <Text style={styles.uploaded}>Uploaded</Text>
          <Text numberOfLines={1} style={styles.fileName}>
            {r.file_name}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View invoice"
            onPress={onViewFile}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Eye size={16} color={theme.colors.textPrimary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete invoice"
            onPress={onDeleteFile}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Trash2 size={16} color="#b91c1c" />
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upload invoice"
          onPress={onUpload}
          style={styles.upload}
        >
          <Upload size={12} color="#0369a1" />
          <Text style={styles.uploadText}>Upload</Text>
        </Pressable>
      )}

      <Text style={styles.sectionLabel}>Paid To</Text>
      {match && !editingName ? (
        <View style={styles.paidView}>
          <View style={styles.flex}>
            <Text style={styles.paidName}>{paidTo.name}</Text>
            <Text style={styles.paidInfo}>PAN: {shownPan || '-'}</Text>
            <Text style={styles.paidInfo}>GST: {shownGst || '-'}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit name"
            onPress={() => setEditingName(true)}
            hitSlop={10}
            style={styles.iconBtn}
          >
            <Pencil size={13} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.paidEdit}>
          <TextField
            label="Name"
            value={paidTo.name}
            maxLength={120}
            onChangeText={(v) => {
              setPaidTo((p) => ({ ...p, name: v }));
              setMenuOpen(true);
            }}
            onFocus={() => {
              focusIn();
              setMenuOpen(true);
            }}
            onBlur={focusOut}
          />
          {menuOpen ? (
            <View style={styles.menu}>
              {options.length === 0 ? (
                <Text style={styles.menuEmpty}>
                  {paidTo.name.trim()
                    ? 'New recipient — enter PAN and GST below'
                    : 'No saved recipients yet'}
                </Text>
              ) : (
                options.map((rec) => (
                  <Pressable
                    key={rec.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Pick recipient ${rec.name}`}
                    onPressIn={() => {
                      picking.current = true;
                    }}
                    onPress={() => pick(rec)}
                    style={styles.menuItem}
                  >
                    <Text style={styles.menuName}>{rec.name}</Text>
                    <Text style={styles.menuSub}>
                      PAN {rec.pan || '—'} · GST {rec.gst_no || '—'}
                    </Text>
                  </Pressable>
                ))
              )}
            </View>
          ) : null}
          {paidTo.name.trim() && !match ? (
            <>
              <TextField
                label="PAN"
                value={paidTo.pan}
                maxLength={10}
                autoCapitalize="characters"
                autoCorrect={false}
                onChangeText={(v) => setPaidTo((p) => ({ ...p, pan: v.toUpperCase() }))}
                onFocus={focusIn}
                onBlur={focusOut}
              />
              <TextField
                label="GST No."
                value={paidTo.gst}
                maxLength={15}
                autoCapitalize="characters"
                autoCorrect={false}
                onChangeText={(v) => setPaidTo((p) => ({ ...p, gst: v.toUpperCase() }))}
                onFocus={focusIn}
                onBlur={focusOut}
              />
            </>
          ) : null}
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
      )}

      <Text style={styles.sectionLabel}>Commission %</Text>
      <View style={styles.pctRow}>
        <View style={styles.pctInput}>
          <TextField
            label="Commission %"
            keyboardType="decimal-pad"
            value={pct}
            onChangeText={setPctDraft}
            onBlur={() => {
              const v = Number(pct) || 0;
              setPctDraft(null);
              if (v !== r.commission_pct) void onUpdate({ commission_pct: v });
            }}
          />
        </View>
        <Text style={styles.muted}>on {inr(c.base)}</Text>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="TDS basis" style={styles.toggle}>
        <ToggleBtn
          label="%TV"
          on={r.include_tds}
          onPress={() => !r.include_tds && void onUpdate({ include_tds: true })}
        />
        <ToggleBtn
          label="%TV-TDS"
          on={!r.include_tds}
          onPress={() => r.include_tds && void onUpdate({ include_tds: false })}
        />
      </View>

      <Text style={styles.sectionLabel}>Payable</Text>
      <View style={styles.payable}>
        <PayRow label="Commission" value={inr(c.commission)} />
        <View style={styles.payRow}>
          <View style={styles.tdsLabel}>
            <Text style={styles.payLabel}>(-) TDS</Text>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="TDS rate"
              style={styles.toggle}
            >
              {(['194C', '194J'] as TdsSection[]).map((sec) => (
                <ToggleBtn
                  key={sec}
                  label={`${TDS_SECTION_RATES[sec]}%`}
                  hint={SECTION_LABEL[sec]}
                  on={r.tds_section === sec}
                  onPress={() => r.tds_section !== sec && void onUpdate({ tds_section: sec })}
                />
              ))}
            </View>
          </View>
          <Text style={styles.payValue}>({inr(c.tds)})</Text>
        </View>
        <PayRow
          label={r.paid_to_gst ? `(+) GST ${COMMISSION_GST_RATE}%` : '(+) GST no GST no.'}
          value={inr(c.gst)}
        />
        <PayRow label="Net Payable" value={inr(c.total)} strong />
      </View>

      <Text style={styles.sectionLabel}>Paid</Text>
      {r.payments.map((pay) => (
        <PaymentEntry
          key={pay.id}
          pay={pay}
          amount={payAmt[pay.id] ?? (pay.amount ? String(pay.amount) : '')}
          onAmount={(v) => setPayAmt((p) => ({ ...p, [pay.id]: v }))}
          banks={banks}
          canDelete={r.payments.length > DEFAULT_PAYMENT_ROWS}
          onPatch={(patch) => onPayment(pay.id, patch)}
          onDelete={() => onRemovePayment(pay.id)}
        />
      ))}
      <View style={styles.netPaid}>
        <Text style={styles.payLabel}>Net Paid</Text>
        <Text style={styles.payValue}>{inr(netPaid)}</Text>
      </View>
    </View>
  );
}

function PaymentEntry({
  pay,
  amount,
  onAmount,
  banks,
  canDelete,
  onPatch,
  onDelete,
}: {
  pay: CommissionPayment;
  amount: string;
  onAmount: (v: string) => void;
  banks: ReceivingAccount[];
  canDelete: boolean;
  onPatch: (patch: PaymentPatch) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const amt = Number(amount) || 0;
  const hasData = !!(
    pay.payment_date ||
    amt > 0 ||
    pay.bank_account_id ||
    pay.payment_mode ||
    pay.remark
  );
  const bank = banks.find((b) => b.id === pay.bank_account_id);
  const bankText = bank ? bankLabel(bank) : '';

  const actions = (
    <View style={styles.payBtns}>
      {editing ? (
        <IconBtn label="Save payment" onPress={() => setEditing(false)}>
          <Check size={14} color="#16a34a" />
        </IconBtn>
      ) : hasData ? (
        <IconBtn label="Edit payment" onPress={() => setEditing(true)}>
          <Pencil size={13} color={theme.colors.textSecondary} />
        </IconBtn>
      ) : null}
      {canDelete ? (
        <IconBtn label="Delete payment entry" onPress={onDelete}>
          <Trash2 size={13} color="#b91c1c" />
        </IconBtn>
      ) : null}
    </View>
  );

  if (!editing && !hasData) {
    return (
      <View style={styles.payEmpty}>
        <IconBtn label="Add payment details" onPress={() => setEditing(true)}>
          <Pencil size={13} color={theme.colors.textSecondary} />
        </IconBtn>
      </View>
    );
  }
  if (!editing) {
    return (
      <View style={styles.payRead}>
        <View style={styles.flex}>
          <Text style={styles.payText}>
            {pay.payment_date ? formatDate(pay.payment_date) : '-'} · {amt > 0 ? inr(amt) : '-'} ·{' '}
            {bankText || '-'} · {pay.payment_mode || '-'}
          </Text>
          {pay.remark ? (
            <View style={styles.remarkRead}>
              <MessageSquare size={11} color="#92400e" />
              <Text style={styles.remarkText}>{pay.remark}</Text>
            </View>
          ) : null}
        </View>
        {actions}
      </View>
    );
  }
  return (
    <View style={styles.payForm}>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <DateField
            label="Date"
            value={pay.payment_date ?? ''}
            onChange={(iso) => {
              if (iso !== (pay.payment_date ?? '')) void onPatch({ payment_date: iso || null });
            }}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="Amount"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={onAmount}
            onBlur={() => {
              const v = Number(amount) || 0;
              if (v !== pay.amount) void onPatch({ amount: v });
            }}
          />
        </View>
      </View>
      <SelectField
        label="Bank"
        value={pay.bank_account_id ? String(pay.bank_account_id) : ''}
        options={[
          { value: '', label: 'Bank' },
          ...banks.map((b) => ({ value: String(b.id), label: bankLabel(b) })),
        ]}
        onChange={(v) => void onPatch({ bank_account_id: v ? Number(v) : null })}
      />
      <SelectField
        label="Mode"
        value={pay.payment_mode}
        options={[
          { value: '', label: 'Mode' },
          ...PAYMENT_MODES.map((m) => ({ value: m, label: m })),
        ]}
        onChange={(v) => void onPatch({ payment_mode: v })}
      />
      <RemarkField value={pay.remark} onSave={(v) => void onPatch({ remark: v })} />
      {actions}
    </View>
  );
}

/** Remark: grows while editing, saved when focus leaves it (only when changed). */
function RemarkField({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  return (
    <TextInput
      accessibilityLabel="Remark"
      placeholder="Remark"
      placeholderTextColor={theme.colors.textTertiary}
      multiline
      maxLength={500}
      value={text}
      onChangeText={setDraft}
      onBlur={() => {
        const v = text.trim();
        setDraft(null);
        if (v !== value) onSave(v);
      }}
      style={styles.remarkInput}
    />
  );
}

function IconBtn({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.iconBtn}
    >
      {children}
    </Pressable>
  );
}

function ToggleBtn({
  label,
  on,
  onPress,
  hint,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  hint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={hint ? `${label} ${hint}` : label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      style={[styles.toggleBtn, on && styles.toggleOn]}
    >
      <Text style={[styles.toggleText, on && styles.toggleTextOn]}>{label}</Text>
    </Pressable>
  );
}

function PayRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.payRow}>
      <Text style={[styles.payLabel, strong && styles.bold]}>{label}</Text>
      <Text style={[styles.payValue, strong && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
  },
  title: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
  empty: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  entry: {
    gap: 8,
    padding: 10,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
  },
  entryHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: {
    fontSize: SIZE.textSmall,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  uploaded: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803d',
    backgroundColor: '#dcfce7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  fileName: { flex: 1, fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  upload: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    minHeight: 34,
    paddingHorizontal: 10,
  },
  uploadText: { fontSize: SIZE.text, color: '#0369a1', fontWeight: '600' },
  iconBtn: { padding: 6 },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: 8 },
  paidView: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  paidName: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  paidInfo: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  paidEdit: { gap: 8 },
  menu: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    backgroundColor: theme.colors.surface,
    maxHeight: 200,
    overflow: 'hidden',
  },
  menuItem: {
    padding: 10,
    minHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  menuName: { fontSize: SIZE.text, fontWeight: '700', color: theme.colors.textPrimary },
  menuSub: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  menuEmpty: { padding: 10, fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  hint: { fontSize: SIZE.textSmall, color: '#b45309' },
  pctRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pctInput: { width: 120 },
  muted: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  toggle: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 6,
    overflow: 'hidden',
  },
  toggleBtn: { minHeight: 30, paddingHorizontal: 10, justifyContent: 'center' },
  toggleOn: { backgroundColor: theme.colors.actionPrimary },
  toggleText: { fontSize: SIZE.textSmall, fontWeight: '600', color: theme.colors.textPrimary },
  toggleTextOn: { color: '#ffffff' },
  payable: { gap: 6 },
  payRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tdsLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  payLabel: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  payValue: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
  bold: { fontWeight: '700' },
  netPaid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  payEmpty: { alignItems: 'flex-end' },
  payRead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  payText: { fontSize: SIZE.text, color: theme.colors.textPrimary },
  payForm: {
    gap: 8,
    padding: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
  },
  payBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  remarkRead: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  remarkText: { flex: 1, fontSize: SIZE.textSmall, color: '#92400e' },
  remarkInput: {
    minHeight: 34,
    maxHeight: 120,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: SIZE.text,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    color: theme.colors.textPrimary,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
  },
  addText: { fontSize: SIZE.textSmall, fontWeight: '500', color: '#334155' },
});
