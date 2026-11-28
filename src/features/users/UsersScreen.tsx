import { Shield, Trash2, UserCheck, UserPlus, UserX } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { toAppError } from '@/api/errors';
import { createUser, deleteUser, listUsers, setUserActive, type AppUser } from '@/api/users';
import {
  AlertBar,
  ConfirmSheet,
  ScrollTable,
  SelectField,
  SIZE,
  TextField,
  type Column,
} from '@/design/compact';
import { Button, Sheet, Text } from '@/design/components';
import { StateView } from '@/design/components/StateView';
import { theme } from '@/design/theme';
import { formatDate } from '@/lib/format';

import {
  EMAIL_DOMAIN,
  EMPTY_CREATE,
  createErrors,
  createdNotice,
  deletedNotice,
  isActive,
  isSuperadmin,
  normaliseEmail,
  statusNotice,
  type CreateForm,
} from './logic';

const KEY = ['users'] as const;

/** More > Users: team logins, activation and deletion (a superadmin screen in the web). */
export function UsersScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const users = useQuery({ queryKey: KEY, queryFn: () => listUsers() });

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY_CREATE);
  const [errors, setErrors] = useState<ReturnType<typeof createErrors>>({});
  const [toggling, setToggling] = useState<AppUser | null>(null);
  const [deleting, setDeleting] = useState<AppUser | null>(null);
  const reload = () => client.invalidateQueries({ queryKey: KEY });

  const create = useMutation({
    mutationFn: () => createUser({ ...form, email: normaliseEmail(form.email) }),
    onSuccess: (u) => {
      setNotice(createdNotice(u.full_name));
      setCreating(false);
      setForm(EMPTY_CREATE);
      void reload();
    },
    onError: (e) => setError(toAppError(e).message || 'Failed to create user'),
  });
  const toggle = useMutation({
    mutationFn: (u: AppUser) => setUserActive(u.id, !isActive(u)),
    onSuccess: (_d, u) => {
      setNotice(statusNotice(u.full_name, !isActive(u)));
      setToggling(null);
      void reload();
    },
    onError: (e) => {
      setError(toAppError(e).message || 'Failed to update user status');
      setToggling(null);
    },
  });
  const remove = useMutation({
    mutationFn: (u: AppUser) => deleteUser(u.id),
    onSuccess: (_d, u) => {
      setNotice(deletedNotice(u.full_name));
      setDeleting(null);
      void reload();
    },
    onError: (e) => {
      setError(toAppError(e).message || 'Failed to delete user');
      setDeleting(null);
    },
  });

  const submitCreate = () => {
    const found = createErrors(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setError(null);
    create.mutate();
  };

  const columns: Column<AppUser>[] = [
    {
      key: 'name',
      title: 'NAME',
      width: 170,
      render: (u) => (
        <View style={styles.nameRow}>
          {isSuperadmin(u) ? <Shield size={14} color="#0369a1" /> : null}
          <Text style={styles.name}>{u.full_name}</Text>
        </View>
      ),
    },
    {
      key: 'email',
      title: 'EMAIL',
      width: 210,
      render: (u) => <Text style={styles.email}>{u.email}</Text>,
    },
    {
      key: 'role',
      title: 'ROLE',
      width: 110,
      render: (u) => (
        <Text style={isSuperadmin(u) ? styles.roleSuper : styles.roleTeam}>{u.role}</Text>
      ),
    },
    {
      key: 'status',
      title: 'STATUS',
      width: 90,
      render: (u) => (
        <Text style={isActive(u) ? styles.active : styles.inactive}>
          {isActive(u) ? 'Active' : 'Inactive'}
        </Text>
      ),
    },
    {
      key: 'created',
      title: 'CREATED AT',
      width: 110,
      render: (u) => (
        <Text style={styles.email}>{u.created_at ? formatDate(u.created_at) : '—'}</Text>
      ),
    },
    {
      key: 'actions',
      title: 'ACTIONS',
      width: 250,
      render: (u) => (
        <View style={styles.actions}>
          {isActive(u) ? (
            <ActionBtn
              label="Deactivate"
              hint={`Deactivate ${u.full_name}`}
              icon={<UserX size={13} color="#b91c1c" />}
              danger
              onPress={() => setToggling(u)}
            />
          ) : (
            <ActionBtn
              label="Activate"
              hint={`Activate ${u.full_name}`}
              icon={<UserCheck size={13} color="#15803d" />}
              success
              onPress={() => setToggling(u)}
            />
          )}
          <ActionBtn
            label="Delete"
            hint={`Delete ${u.full_name}`}
            icon={<Trash2 size={13} color="#b91c1c" />}
            danger
            onPress={() => setDeleting(u)}
          />
        </View>
      ),
    },
  ];

  const toggleActive = toggling ? isActive(toggling) : true;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Users
        </Text>
        <Text style={styles.subtitle}>Manage team members and access activation</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Create Team Login"
        onPress={() => {
          setErrors({});
          setCreating(true);
        }}
        style={styles.create}
      >
        <UserPlus size={16} color="#ffffff" />
        <Text style={styles.createText}>Create Team Login</Text>
      </Pressable>

      {notice ? (
        <AlertBar tone="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}
      {error ? <AlertBar tone="danger" message={error} onDismiss={() => setError(null)} /> : null}

      <StateView
        isLoading={users.isPending}
        error={users.error}
        onRetry={() => void users.refetch()}
        isEmpty={(users.data ?? []).length === 0}
        emptyTitle={'No users found. Click "Create Team Login" to add your first user.'}
      >
        <ScrollTable columns={columns} rows={users.data ?? []} rowKey={(u) => String(u.id)} />
      </StateView>

      <Sheet
        visible={creating}
        title="Create Team Login"
        onClose={() => !create.isPending && setCreating(false)}
      >
        <ScrollView
          style={styles.formScroll}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          <View style={styles.form}>
            <TextField
              label="Full Name *"
              value={form.full_name}
              onChangeText={(v) => setForm((f) => ({ ...f, full_name: v }))}
            />
            {errors.full_name ? <Text style={styles.fieldError}>{errors.full_name}</Text> : null}
            <TextField
              label="Email Address *"
              value={form.email}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={(v) => setForm((f) => ({ ...f, email: v }))}
            />
            {errors.email ? <Text style={styles.fieldError}>{errors.email}</Text> : null}
            <Text style={styles.hint}>Domain: {EMAIL_DOMAIN} (enter username or full email)</Text>
            <SelectField
              label="Role Permission *"
              value={form.role}
              options={[
                { value: 'Team', label: 'TEAM (Operational Access)' },
                { value: 'Superadmin', label: 'SUPERADMIN (Full Management & Approvals)' },
              ]}
              onChange={(v) => setForm((f) => ({ ...f, role: v as 'Team' | 'Superadmin' }))}
            />
            <Text style={styles.hint}>
              Team members have operational access. Superadmins have approval and user admin rights.
            </Text>
          </View>
        </ScrollView>
        <Button
          title="Create Team Login"
          loading={create.isPending}
          disabled={create.isPending}
          onPress={submitCreate}
        />
      </Sheet>

      <ConfirmSheet
        visible={toggling !== null}
        title={toggleActive ? 'Confirm Deactivation' : 'Confirm Activation'}
        confirmLabel={toggleActive ? 'Deactivate User' : 'Activate User'}
        destructive={toggleActive}
        busy={toggle.isPending}
        onConfirm={() => toggling && toggle.mutate(toggling)}
        onClose={() => setToggling(null)}
      >
        <View style={styles.form}>
          <Text>
            Are you sure you want to {toggleActive ? 'deactivate' : 'activate'}{' '}
            <Text style={styles.name}>{toggling?.full_name}</Text> ({toggling?.email})?
          </Text>
          {toggleActive ? (
            <View style={styles.warning}>
              <Text style={styles.warningText}>
                Deactivating this user will prevent them from signing in or performing operations in
                the system.
              </Text>
            </View>
          ) : null}
        </View>
      </ConfirmSheet>

      <ConfirmSheet
        visible={deleting !== null}
        title="Delete User"
        confirmLabel="Delete User"
        destructive
        busy={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onClose={() => setDeleting(null)}
      >
        <View style={styles.form}>
          <Text>
            Are you sure you want to permanently delete user{' '}
            <Text style={styles.name}>{deleting?.full_name}</Text> ({deleting?.email})?
          </Text>
          <View style={styles.danger}>
            <Text style={styles.dangerText}>
              This action is permanent and cannot be undone. All access credentials for this user
              will be removed.
            </Text>
          </View>
        </View>
      </ConfirmSheet>
    </ScrollView>
  );
}

function ActionBtn({
  label,
  hint,
  icon,
  onPress,
  danger,
  success,
}: {
  label: string;
  hint: string;
  icon: React.ReactNode;
  onPress: () => void;
  danger?: boolean;
  success?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      onPress={onPress}
      hitSlop={6}
      style={[styles.btn, danger && styles.btnDanger, success && styles.btnSuccess]}
    >
      {icon}
      <Text
        style={[styles.btnText, danger && styles.btnTextDanger, success && styles.btnTextSuccess]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: SIZE.pad, gap: SIZE.gap + 2 },
  head: { gap: 2 },
  title: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  subtitle: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  create: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: theme.colors.actionPrimary,
  },
  createText: { fontSize: SIZE.text, fontWeight: '600', color: '#ffffff' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: SIZE.text, fontWeight: '600', color: theme.colors.textPrimary },
  email: { fontSize: SIZE.text, color: theme.colors.textSecondary },
  roleSuper: {
    alignSelf: 'flex-start',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: '#0369a1',
    backgroundColor: '#e0f2fe',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  roleTeam: {
    alignSelf: 'flex-start',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  active: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '600',
    color: '#15803d',
    backgroundColor: '#dcfce7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  inactive: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  actions: { flexDirection: 'row', gap: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
  },
  btnDanger: { borderColor: '#fca5a5', backgroundColor: '#fef2f2' },
  btnSuccess: { borderColor: '#86efac' },
  btnText: { fontSize: SIZE.textSmall, fontWeight: '600', color: theme.colors.textPrimary },
  btnTextDanger: { color: '#b91c1c' },
  btnTextSuccess: { color: '#15803d' },
  formScroll: { maxHeight: 380 },
  form: { gap: 10 },
  fieldError: { fontSize: SIZE.textSmall, color: '#b91c1c' },
  hint: { fontSize: SIZE.textSmall, color: theme.colors.textSecondary },
  warning: {
    padding: 10,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 8,
  },
  warningText: { fontSize: SIZE.textSmall, color: '#92400e' },
  danger: {
    padding: 10,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
  },
  dangerText: { fontSize: SIZE.textSmall, color: '#991b1b' },
});
