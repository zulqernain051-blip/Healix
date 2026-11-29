import type { ComponentProps } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import { Dialog } from 'react-native-paper';
import { SPACING } from '../../theme';
import { useAppTheme } from '../../theme/ThemeProvider';

export function ClinicalDialog({ style, ...props }: ComponentProps<typeof Dialog>) {
  const { width } = useWindowDimensions();
  const { colors } = useAppTheme();
  return <Dialog {...props} style={[
    style, { alignSelf: 'center', marginHorizontal: 0, width: Math.min(width - SPACING.xl * 2, 500),
      borderRadius: 0, backgroundColor: colors.surfaceCard },
  ]} />;
}

ClinicalDialog.Title = Dialog.Title;
ClinicalDialog.Actions = Dialog.Actions;
ClinicalDialog.Content = function ClinicalDialogContent({ children, ...props }: ComponentProps<typeof Dialog.Content>) {
  const { height } = useWindowDimensions();
  return <Dialog.Content {...props}>
    <ScrollView style={{ maxHeight: height * 0.55 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  </Dialog.Content>;
};
