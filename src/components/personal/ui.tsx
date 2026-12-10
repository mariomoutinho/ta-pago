import { useState, type ReactNode } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";
import { useTheme } from "@/hooks/use-theme";
import { Fonts, Spacing } from "@/constants/theme";
import X from 'lucide-react-native/icons/x';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoginVisual } from '@/constants/login';
export function Label({
  children,
  muted = false,
  size = 14,
  bold = false,
}: {
  children: ReactNode;
  muted?: boolean;
  size?: number;
  bold?: boolean;
}) {
  const t = useTheme();
  return (
    <Text
      style={{
        color: muted ? t.textSecondary : t.text,
        fontFamily: Fonts.sans,
        fontSize: size,
        lineHeight: size * 1.5,
        fontWeight: bold ? "700" : "400",
      }}
    >
      {children}
    </Text>
  );
}
export function Heading({
  title,
  subtitle,
  action,
  eyebrow = "ÁREA PERSONAL / TÁ PAGO",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <View style={s.heading}>
      <View style={{ flex: 1, minWidth: 200 }}>
        <Label size={11} muted>
          {eyebrow}
        </Label>
        <Text
          accessibilityRole="header"
          style={[s.title, { color: useTheme().text }]}
        >
          {title}
        </Text>
        {subtitle && <Label muted>{subtitle}</Label>}
      </View>
      {action}
    </View>
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        s.card,
        { backgroundColor: t.background, borderColor: t.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Button({
  children,
  onPress,
  variant = "primary",
  disabled = false,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  label?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        label ?? (typeof children === "string" ? children : undefined)
      }
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          backgroundColor:
            variant === "primary"
              ? t.primaryAction
              : variant === "danger"
                ? t.dangerSoft
                : t.backgroundElement,
          borderColor: variant === "primary" ? t.primaryAction : t.controlBorder,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: Fonts.sans,
          fontWeight: "600",
          fontSize: 13,
          color:
            variant === "primary"
              ? "#fff"
              : variant === "danger"
                ? t.danger
                : t.text,
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}
export function Field({ label, trailingAction, leadingIcon, appearance, ...props }: TextInputProps & { label: string; trailingAction?: ReactNode; leadingIcon?: ReactNode; appearance?: 'login' }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7, marginBottom: 14, flexGrow: 1 }}>
      <Label size={appearance === 'login' ? 13 : 12} muted>
        {label}
      </Label>
      <View style={{ position: "relative" }}><TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.textSecondary}
        {...props}
        onFocus={event => { if (appearance === 'login') setFocused(true); props.onFocus?.(event); }}
        onBlur={event => { if (appearance === 'login') setFocused(false); props.onBlur?.(event); }}
        style={[
          s.input,
          {
            color: t.text,
            backgroundColor: t.background,
            borderColor: t.controlBorder,
          },
          props.multiline && { minHeight: 88, textAlignVertical: "top" },
          appearance === 'login' && { minHeight: LoginVisual.fieldHeight, borderRadius: LoginVisual.fieldRadius, backgroundColor: t.backgroundElement, borderColor: focused ? t.focusRing : t.controlBorder, fontSize: 15, boxShadow: focused ? `0 0 0 2px ${t.brand}18, inset 0 1px 0 ${t.text}0a` : `inset 0 1px 0 ${t.text}06` },
          !!leadingIcon && { paddingLeft: 48 },
          !!trailingAction && { paddingRight: 56 },
          props.style,
        ]}
      />
      {!!leadingIcon && <View pointerEvents="none" accessible={false} style={{ position: 'absolute', left: 16, top: 0, bottom: 0, justifyContent: 'center' }}>{leadingIcon}</View>}
      {!!trailingAction && <View style={{ position: "absolute", right: 4, top: 0, bottom: 0, justifyContent: "center" }}>{trailingAction}</View>}
      </View>
    </View>
  );
}
export function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 8, marginBottom: 16 }}>
      <Label size={12} muted>
        {label}
      </Label>
      <View style={s.row}>
        {options.map((o) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${o.label}`}
            accessibilityState={{ checked: value === o.value }}
            aria-checked={value === o.value}
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[
              s.choice,
              {
                backgroundColor:
                  value === o.value ? t.accentSoft : t.background,
                borderColor: value === o.value ? t.accent : t.border,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                color: value === o.value ? t.accent : t.text,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  const t = useTheme();
  return children ? (
    <View
      accessibilityRole={error ? "alert" : "text"}
      style={{
        padding: 14,
        borderRadius: 10,
        backgroundColor: error ? t.dangerSoft : t.backgroundElement,
        marginVertical: 10,
      }}
    >
      <Text
        style={{
          color: error ? t.danger : t.textSecondary,
          fontSize: 13,
          lineHeight: 20,
        }}
      >
        {children}
      </Text>
    </View>
  ) : null;
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 35, gap: 12 }}>
      <Label size={18} bold>
        {title}
      </Label>
      <Label muted>{description}</Label>
      {action}
    </View>
  );
}
export function Dialog({
  title,
  children,
  onClose,
  animationType = 'fade',
  closeOnBackdrop = false,
  compact = false,
  presentation,
  subtitle,
  headerControls,
  footer,
  headerIcon,
  decoration,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  animationType?: 'none' | 'fade';
  closeOnBackdrop?: boolean;
  compact?: boolean;
  presentation?: 'preset' | 'activities';
  subtitle?: string;
  headerControls?: ReactNode;
  footer?: ReactNode;
  headerIcon?: ReactNode;
  decoration?: ReactNode;
}) {
  const t = useTheme();
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const preset = presentation === 'preset';
  const activities = presentation === 'activities';
  const padding = width < 600 ? 16 : 24;
  const [closeFocused, setCloseFocused] = useState(false);
  return (
    <Modal transparent visible accessibilityLabel={preset ? title : undefined} animationType={preset ? 'none' : animationType} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[s.overlay, preset && { padding: width < 600 ? 12 : 24, backgroundColor: t.overlay }, activities && { paddingHorizontal: 12, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(16, insets.bottom), backgroundColor: t.overlay }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {closeOnBackdrop && <Pressable testID="dialog-backdrop" accessibilityRole="button" accessibilityLabel={`Fechar ${title}`} onPress={onClose} style={StyleSheet.absoluteFill} />}
        <View
          accessibilityViewIsModal
          testID="dialog-panel"
          style={[
            s.dialog,
            { backgroundColor: compact?t.backgroundElement:t.background, maxHeight: height * 0.92,...(compact?{maxWidth:380,borderRadius:18,borderWidth:1,borderColor:t.border}:{}) },
            preset && { maxWidth: 720, maxHeight: height * 0.88, borderRadius: 18, borderWidth: 1, borderColor: t.border, boxShadow: `0 16px 48px ${t.shadow}` },
            activities && { maxWidth: 420, maxHeight: height - Math.max(16, insets.top) - Math.max(16, insets.bottom), borderRadius: 18, borderWidth: 1, borderColor: `${t.brand}55`, boxShadow: `0 8px 28px ${t.shadow}` },
          ]}
        >
          {decoration && <View pointerEvents="none" style={StyleSheet.absoluteFill}>{decoration}</View>}
          <View
            style={[
              s.row,
              {
                justifyContent: "space-between",
                padding: preset ? padding : compact?12:20,
                paddingLeft: preset ? padding : compact?18:20,
                borderBottomWidth: compact || preset ? 0 : 1,
                borderColor: t.border,
                ...(activities ? { padding: 12, paddingLeft: 14, gap: 8, flexWrap: 'nowrap', borderBottomWidth: 1, borderColor: t.borderSubtle } : {}),
              },
            ]}
          >
            {headerIcon}
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Label size={activities ? 17 : preset ? width < 600 ? 23 : 28 : compact?17:20} bold>
              {title}
            </Label>{subtitle && <Label size={14} muted>{subtitle}</Label>}</View>
            {preset ? <Pressable accessibilityRole="button" accessibilityLabel={`Fechar ${title}`} onPress={onClose} onFocus={() => setCloseFocused(true)} onBlur={() => setCloseFocused(false)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 9, borderWidth: 1, borderColor: closeFocused ? t.focusRing : t.controlBorder, backgroundColor: pressed ? t.backgroundSelected : t.backgroundElement, alignItems: 'center', justifyContent: 'center' })}><X size={19} color={t.textSecondary} /></Pressable> : compact?<Pressable accessibilityRole="button" accessibilityLabel={`Fechar ${title}`} onPress={onClose} style={({pressed})=>({width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:10,backgroundColor:t.background,opacity:pressed?.7:1})}><X size={19} color={t.textSecondary}/></Pressable>:<Button variant="secondary" onPress={onClose}>
              Fechar
            </Button>}
          </View>
          {headerControls && <View style={{ paddingHorizontal: activities ? 14 : padding, paddingTop: activities ? 14 : 0, paddingBottom: activities ? 12 : 16 }}>{headerControls}</View>}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={preset || activities ? { flexShrink: 1, minHeight: 0 } : undefined}
            contentContainerStyle={{ padding: activities ? 12 : preset ? padding : compact?18:24,paddingTop:preset || activities ? 0 : compact?4:24 }}
          >
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: activities ? 12 : padding, paddingVertical: activities ? 12 : 16, borderTopWidth: 1, borderTopColor: t.borderSubtle, alignItems: activities ? 'stretch' : 'center' }}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Confirm({
  title,
  description,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog title={title} onClose={onClose}>
      <Label>{description}</Label>
      <Notice error>{error}</Notice>
      <View style={s.row}>
        <Button variant="secondary" onPress={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={busy}
          variant="danger"
          onPress={async () => {
            setBusy(true);
            try {
              await onConfirm();
              onClose();
            } catch (e) {
              setError(
                e instanceof Error ? e.message : "Não foi possível concluir",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          Confirmar
        </Button>
      </View>
    </Dialog>
  );
}
export function Badge({ children, contrast = false }: { children: ReactNode; contrast?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={{
        backgroundColor: contrast ? t.backgroundSelected : t.backgroundElement,
        borderWidth: contrast ? 1 : 0,
        borderColor: t.border,
        borderRadius: 20,
        paddingHorizontal: 10,
        paddingVertical: 4,
        alignSelf: "flex-start",
      }}
    >
      <Label size={11}>{children}</Label>
    </View>
  );
}
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 14, marginVertical: 14 }}>
      <Label size={18} bold>
        {title}
      </Label>
      {children}
    </View>
  );
}
export const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 18,
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -1,
    marginVertical: 8,
  },
  card: { borderWidth: 1, borderRadius: 18, padding: 22, marginBottom: 18 },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 17,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    minHeight: 46,
    fontSize: 14,
    fontFamily: Fonts.sans,
  },
  choice: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 9,
    minHeight: 42,
    justifyContent: "center",
  },
  overlay: {
    flex: 1,
    backgroundColor: "#000000aa",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  dialog: {
    width: "100%",
    maxWidth: 880,
    borderRadius: 20,
    overflow: "hidden",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.three },
  column: { flex: 1, minWidth: 240 },
});
