import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '../../../src/components/BrandLogo';
import { ScreenBackground } from '../../../src/components/ScreenBackground';
import { useAuth } from '../../../src/context/AuthContext';
import { useStore } from '../../../src/context/StoreContext';
import { useDeviceFontScale } from '../../../src/hooks/useDeviceFontScale';
import { COLORS, LAYOUT, NEUMORPHIC, SPACING } from '../../../src/theme/theme';

/** Cambiar a false para volver al diseño anterior de botones apilados */
const USE_GRID_ACTIONS = true;

interface GridTileProps {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress: () => void;
  highlighted?: boolean;
}

function ActionGridTile({ label, icon, onPress, highlighted = false }: GridTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.gridTile,
        highlighted ? styles.gridTilePrimary : styles.gridTileSecondary,
        pressed && NEUMORPHIC.tilePressed,
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={highlighted ? 36 : 30}
        color={highlighted ? '#0F3D39' : COLORS.text}
      />
      <Text
        variant="titleMedium"
        style={[styles.tileLabel, highlighted && styles.tileLabelPrimary]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function InicioScreen() {
  const { usuario } = useAuth();
  const { anotaciones, stock, lotes } = useStore();
  const { isWideScreen, isLargeFont } = useDeviceFontScale();
  const insets = useSafeAreaInsets();
  const idSucursal = usuario?.idSucursal ?? 1;

  const avisosBajoStock = useMemo(
    () =>
      stock
        .filter(
          (s) =>
            s.idSucursal === idSucursal &&
            s.activo &&
            (s.estadoStock === 'BAJO' || s.estadoStock === 'AGOTADO'),
        )
        .sort((a, b) => a.cantidadDisponibleKg - b.cantidadDisponibleKg),
    [stock, idSucursal],
  );

  const avisosVencimiento = useMemo(() => {
    const prodMap = new Map(
      stock
        .filter((s) => s.idSucursal === idSucursal && s.activo)
        .map((s) => [s.idProducto, s]),
    );
    return lotes
      .filter(
        (l) =>
          l.idSucursal === idSucursal &&
          l.cantidadRestanteKg > 0 &&
          Boolean(l.fechaVencimiento) &&
          prodMap.has(l.idProducto),
      )
      .map((l) => {
        const diffDays = Math.ceil(
          (new Date(`${l.fechaVencimiento}T00:00:00`).getTime() - Date.now()) / 86400000,
        );
        const prod = prodMap.get(l.idProducto)!;
        return {
          idLote: l.idLote,
          idProducto: l.idProducto,
          nombre: prod.nombre,
          pesoBolsaKg: prod.pesoBolsaKg,
          cantidadRestanteKg: l.cantidadRestanteKg,
          fechaVencimiento: l.fechaVencimiento!,
          diffDays,
        };
      })
      .filter((x) => x.diffDays <= 30)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [lotes, stock, idSucursal]);

  const notas = useMemo(
    () =>
      anotaciones
        .filter((a) => a.idSucursal === idSucursal)
        .sort((a, b) => b.fechaCreacion.localeCompare(a.fechaCreacion)),
    [anotaciones, idSucursal],
  );

  return (
    <ScreenBackground>
      <View
        style={[
          styles.container,
          {
            paddingTop: isWideScreen ? SPACING.xl : SPACING.lg,
            paddingBottom: Math.max(insets.bottom, 0) + SPACING.xxl,
          },
          isWideScreen && styles.containerWide,
        ]}
      >
        {/* Logo compacto arriba para identidad y respiro respecto al notch */}
        <View style={styles.logoHeader}>
          <BrandLogo variant="compact" />
        </View>

        {/* Cuadro de anotaciones arriba con scroll interno propio */}
        <View style={styles.notesCard}>
          <View style={styles.notesHeader}>
            <Text variant="titleMedium" style={styles.title} numberOfLines={2}>
              Anotaciones ({notas.length}
              {avisosBajoStock.length > 0 ? ` · ${avisosBajoStock.length} stock bajo` : ''}
              {avisosVencimiento.length > 0 ? ` · ${avisosVencimiento.length} por vencer` : ''})
            </Text>
            <Button compact onPress={() => router.push('/(encargado)/anotaciones')}>
              Editar
            </Button>
          </View>
          <Divider style={styles.divider} />
          <ScrollView
            style={styles.notesScroll}
            contentContainerStyle={styles.notesContent}
            nestedScrollEnabled
          >
            {notas.length === 0 && avisosBajoStock.length === 0 && avisosVencimiento.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                Sin anotaciones pendientes en esta sucursal.
              </Text>
            ) : (
              <>
                {notas.map((n, idx) => (
                  <View key={n.idAnotacion} style={styles.noteItem}>
                    <Text variant="bodyLarge" style={styles.noteText}>
                      • {n.contenido}
                    </Text>
                    <Text variant="bodySmall" style={styles.muted}>
                      {new Date(n.fechaCreacion).toLocaleDateString('es-AR')} · {n.autorNombre}
                    </Text>
                    {idx < notas.length - 1 ||
                    avisosBajoStock.length > 0 ||
                    avisosVencimiento.length > 0 ? (
                      <Divider style={styles.divider} />
                    ) : null}
                  </View>
                ))}

                {avisosVencimiento.length > 0 ? (
                  <View style={styles.lowStockSection}>
                    {avisosVencimiento.map((v) => {
                      const vencido = v.diffDays < 0;
                      return (
                        <View
                          key={`exp-${v.idLote}`}
                          style={[styles.lowStockRow, vencido && styles.lowStockRowErr]}
                        >
                          <MaterialCommunityIcons
                            name="calendar-alert"
                            size={18}
                            color={vencido ? COLORS.errText : COLORS.warnText}
                          />
                          <View style={styles.lowStockInfo}>
                            <Text
                              variant="bodyMedium"
                              style={[
                                styles.lowStockTitle,
                                { color: vencido ? COLORS.errText : COLORS.warnText },
                              ]}
                            >
                              {vencido ? 'Vencido' : 'Por vencer'}: {v.nombre} ({v.pesoBolsaKg} kg)
                            </Text>
                            <Text variant="bodySmall" style={styles.muted}>
                              Lote #{v.idLote} ({v.cantidadRestanteKg.toFixed(1)} kg) · Vence{' '}
                              {v.fechaVencimiento}
                              {!vencido ? ` (en ${v.diffDays}d)` : ''}
                            </Text>
                          </View>
                          <Button
                            compact
                            mode="outlined"
                            onPress={() => router.push('/(encargado)/(tabs)/stock')}
                            textColor={vencido ? COLORS.errText : COLORS.warnText}
                            style={styles.reponerBtn}
                          >
                            Ver
                          </Button>
                        </View>
                      );
                    })}
                    {avisosBajoStock.length > 0 ? <Divider style={styles.divider} /> : null}
                  </View>
                ) : null}

                {avisosBajoStock.length > 0 ? (
                  <View style={styles.lowStockSection}>
                    {avisosBajoStock.map((p) => {
                      const agotado = p.estadoStock === 'AGOTADO';
                      return (
                        <View
                          key={`low-${p.idProducto}`}
                          style={[styles.lowStockRow, agotado && styles.lowStockRowErr]}
                        >
                          <MaterialCommunityIcons
                            name={agotado ? 'alert-circle-outline' : 'alert-outline'}
                            size={18}
                            color={agotado ? COLORS.errText : COLORS.warnText}
                          />
                          <View style={styles.lowStockInfo}>
                            <Text
                              variant="bodyMedium"
                              style={[
                                styles.lowStockTitle,
                                { color: agotado ? COLORS.errText : COLORS.warnText },
                              ]}
                            >
                              {agotado ? 'Sin stock' : 'Stock bajo'}: {p.nombre} ({p.pesoBolsaKg} kg)
                            </Text>
                            <Text variant="bodySmall" style={styles.muted}>
                              Quedan {p.cantidadDisponibleKg.toFixed(1)} kg (mín. {p.stockMinimoKg} kg) ·
                              Se quita al reponer
                            </Text>
                          </View>
                          <Button
                            compact
                            mode="outlined"
                            onPress={() => router.push('/(encargado)/ingresar-lote')}
                            textColor={agotado ? COLORS.errText : COLORS.warnText}
                            style={styles.reponerBtn}
                          >
                            Reponer
                          </Button>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        </View>

        {USE_GRID_ACTIONS ? (
          <View style={styles.gridBox}>
            <View style={[styles.gridRow, isLargeFont && styles.gridRowStacked]}>
              <ActionGridTile
                label="Registrar Nuevo Stock"
                icon="plus-box-outline"
                onPress={() => router.push('/(encargado)/ingresar-lote')}
              />
              <ActionGridTile
                label="Vender"
                icon="cart-outline"
                highlighted
                onPress={() => router.push('/(encargado)/(tabs)/vender')}
              />
            </View>
            <View style={[styles.gridRow, isLargeFont && styles.gridRowStacked]}>
              <ActionGridTile
                label="Editar Stock"
                icon="package-variant-closed"
                onPress={() => router.push('/(encargado)/(tabs)/stock')}
              />
              <ActionGridTile
                label="Cuenta y Operaciones"
                icon="account-cog-outline"
                onPress={() => router.push('/(encargado)/(tabs)/mas')}
              />
            </View>
          </View>
        ) : (
          /* Layout anterior guardado para revertir si hace falta */
          <View style={styles.actionsBox}>
            <Button
              mode="contained"
              icon="cart-outline"
              onPress={() => router.push('/(encargado)/(tabs)/vender')}
              buttonColor={COLORS.accent}
              textColor={COLORS.text}
              contentStyle={styles.primaryContent}
              labelStyle={styles.primaryLabel}
            >
              Vender
            </Button>

            <Button
              mode="outlined"
              icon="plus-box-outline"
              onPress={() => router.push('/(encargado)/ingresar-lote')}
              contentStyle={styles.secondaryContent}
              style={styles.secondaryBtn}
              textColor={COLORS.text}
            >
              Registrar Nuevo Stock
            </Button>

            <Button
              mode="outlined"
              icon="package-variant-closed"
              onPress={() => router.push('/(encargado)/(tabs)/stock')}
              contentStyle={styles.secondaryContent}
              style={styles.secondaryBtn}
              textColor={COLORS.text}
            >
              Editar Stock
            </Button>

            <Button
              mode="outlined"
              icon="account-cog-outline"
              onPress={() => router.push('/(encargado)/(tabs)/mas')}
              contentStyle={styles.secondaryContent}
              style={styles.secondaryBtn}
              textColor={COLORS.text}
            >
              Cuenta y Operaciones
            </Button>
          </View>
        )}
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.lg,
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: LAYOUT.encargadoMaxWidth,
    alignSelf: 'center',
  },
  containerWide: {
    paddingHorizontal: SPACING.xl,
    gap: 20,
  },
  logoHeader: {
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xs,
  },
  notesCard: {
    flex: 1,
    minHeight: 160,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
    ...NEUMORPHIC.card,
  },
  notesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  notesScroll: {
    flex: 1,
  },
  notesContent: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  gridBox: {
    gap: SPACING.md,
  },
  gridRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  gridRowStacked: {
    flexDirection: 'column',
  },
  gridTile: {
    flex: 1,
    minHeight: 118,
    padding: SPACING.lg,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  gridTileSecondary: {
    backgroundColor: COLORS.surface,
    ...NEUMORPHIC.tile,
  },
  gridTilePrimary: {
    backgroundColor: '#CFE9E4',
    ...NEUMORPHIC.tilePrimary,
    borderWidth: 2,
    borderColor: COLORS.secondary,
  },
  tileIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconWrapPrimary: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  tileLabel: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 21,
    textAlign: 'center',
  },
  tileLabelPrimary: {
    color: '#0F3D39',
    fontSize: 19,
    lineHeight: 24,
  },
  actionsBox: {
    gap: SPACING.md,
  },
  primaryContent: {
    minHeight: 56,
  },
  primaryLabel: {
    fontSize: 17,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSubtle,
  },
  secondaryContent: {
    minHeight: 50,
  },
  title: {
    flex: 1,
    color: COLORS.text,
    fontWeight: '700',
  },
  muted: {
    color: COLORS.mutedText,
  },
  divider: {
    backgroundColor: COLORS.borderSubtle,
  },
  noteItem: {
    gap: 4,
  },
  noteText: {
    color: COLORS.text,
  },
  lowStockSection: {
    gap: 8,
  },
  lowStockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warnBg,
    borderColor: COLORS.warnText,
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
  },
  lowStockRowErr: {
    backgroundColor: COLORS.errBg,
    borderColor: COLORS.errText,
  },
  lowStockInfo: {
    flex: 1,
    gap: 2,
  },
  lowStockTitle: {
    fontWeight: '700',
  },
  reponerBtn: {
    borderColor: COLORS.borderStrong,
  },
});
