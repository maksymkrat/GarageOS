import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExternalLink } from '@/components/external-link';
import { ArrowUpRightIcon, ExitIcon } from '@/components/icons';
import { LogoMark } from '@/components/logo-mark';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Screen } from '@/components/ui/screen';
import { mockDueCount } from '@/lib/due-mock';
import { PRIVACY_URL } from '@/lib/links';
import { useSession } from '@/lib/session';
import { useDeleteAccount } from '@/queries/use-auth';
import { useClientVehicles } from '@/queries/use-client-vehicles';
import { useMyVehicles } from '@/queries/use-vehicles';
import { colors, radius, spacing } from '@/theme/tokens';

export default function HomeScreen() {
  const router = useRouter();
  const { signOut } = useSession();
  const clientVehicles = useClientVehicles();
  const vehicles = useMyVehicles();
  const deleteAccount = useDeleteAccount();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const clientVehicleCount = clientVehicles.data?.length ?? 0;
  const inWorkCount =
    clientVehicles.data?.filter(
      (vehicle) => vehicle.status === 'in_work' || vehicle.status === 'waiting_part',
    ).length ?? 0;
  const readyCount =
    clientVehicles.data?.filter((vehicle) => vehicle.status === 'ready').length ?? 0;
  const vehicleCount = vehicles.data?.length ?? 0;
  const dueCount = mockDueCount(vehicles.data);

  return (
    <Screen style={styles.screen}>
      <View style={styles.brandRow}>
        <LogoMark size={40} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Вийти"
          hitSlop={8}
          onPress={signOut}
          style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
          <ExitIcon color={colors.amber} />
        </Pressable>
      </View>

      <View style={styles.tagline}>
        <Text style={styles.taglineLine}>Керуй роботою —</Text>
        <Text style={[styles.taglineLine, styles.taglineAccent]}>в одному застосунку</Text>
      </View>

      <View style={styles.cards}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/garage')}
          style={({ pressed }) => [styles.card, styles.serviceCard, pressed && styles.pressed]}>
          <View style={[styles.ring, styles.ringOuter]} />
          <View style={[styles.ring, styles.ringInner]} />

          <View style={styles.cardHead}>
            <View style={styles.arrow}>
              <ArrowUpRightIcon color={colors.cream} />
            </View>
          </View>

          <Text style={styles.serviceTitle}>Сервіс</Text>

          <View style={[styles.stats, styles.serviceStats]}>
            <Stat value={clientVehicleCount} label="авто" onDark />
            <Stat value={inWorkCount} label="в роботі" onDark />
            <Stat value={readyCount} label="готові" onDark accent />
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/personal')}
          style={({ pressed }) => [styles.card, styles.personalCard, pressed && styles.pressed]}>
          <View style={styles.cardHead}>
            <View style={styles.arrow}>
              <ArrowUpRightIcon color={colors.cream} />
            </View>
          </View>

          <Text style={styles.personalTitle}>Гараж</Text>

          <View style={[styles.stats, styles.personalStats]}>
            <Stat value={vehicleCount} label="одиниці" />
            <Stat value={dueCount} label="потребує уваги" accent />
          </View>
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerNote}>Більше розділів — незабаром</Text>

        {deleteAccount.isError && (
          <Text style={styles.footerError}>{deleteAccount.error.message}</Text>
        )}

        <View style={styles.footerLinks}>
          <ExternalLink href={PRIVACY_URL} style={styles.footerLink}>
            Політика конфіденційності
          </ExternalLink>
          <Pressable
            accessibilityRole="button"
            disabled={deleteAccount.isPending}
            hitSlop={8}
            onPress={() => setConfirmingDelete(true)}
            style={({ pressed }) => pressed && styles.pressed}>
            <Text style={[styles.footerLink, styles.footerDanger]}>
              {deleteAccount.isPending ? 'Видаляємо…' : 'Видалити акаунт'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ConfirmDialog
        visible={confirmingDelete}
        title="Видалити акаунт?"
        body="Ваша техніка, журнал обслуговування й фото зникнуть назавжди. Це не скасувати."
        confirmLabel="Видалити"
        onConfirm={() => {
          setConfirmingDelete(false);
          deleteAccount.mutate();
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  );
}

interface StatProps {
  value: number;
  label: string;
  onDark?: boolean;
  accent?: boolean;
}

function Stat({ value, label, onDark, accent }: StatProps) {
  const valueColor = accent ? colors.orange : onDark ? colors.cream : colors.ink;
  const labelColor = onDark ? 'rgba(237, 232, 223, 0.5)' : colors.warmMuted;

  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: valueColor }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: labelColor }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  signOut: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagline: {
    marginTop: 40,
  },
  taglineLine: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.text,
  },
  taglineAccent: {
    color: colors.orange,
  },
  cards: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  card: {
    flex: 1,
    aspectRatio: 1,
    justifyContent: 'space-between',
    borderRadius: radius.xxl,
    padding: spacing.lg,
    overflow: 'hidden',
  },
  pressed: {
    transform: [{ scale: 0.985 }],
  },
  serviceCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  personalCard: {
    backgroundColor: colors.warmSurface,
    borderWidth: 1,
    borderColor: colors.warmBorder,
  },
  ring: {
    position: 'absolute',
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  ringOuter: {
    width: 104,
    height: 104,
    right: -20,
    top: -20,
    borderColor: 'rgba(201, 123, 34, 0.3)',
  },
  ringInner: {
    width: 152,
    height: 152,
    right: -44,
    top: -44,
    borderColor: 'rgba(201, 123, 34, 0.15)',
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  personalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.ink,
  },
  stats: {
    gap: 2,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  serviceStats: {
    borderTopColor: 'rgba(237, 232, 223, 0.1)',
  },
  personalStats: {
    borderTopColor: 'rgba(26, 23, 20, 0.1)',
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  statValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
  },
  footer: {
    marginTop: 'auto',
    alignItems: 'center',
    gap: spacing.md,
  },
  footerNote: {
    fontSize: 11,
    color: colors.textFaint,
  },
  footerError: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.dangerOnInk,
  },
  footerLinks: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  footerLink: {
    fontSize: 12,
    color: colors.textMuted,
  },
  footerDanger: {
    color: colors.dangerOnInk,
  },
});
