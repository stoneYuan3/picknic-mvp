import { StyleSheet, View } from 'react-native';

import { PhotoStep } from '@/components/donate/photo-step';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { LABEL_SECTIONS, type PhotoStepKind } from '@/lib/donations/steps';

type LabelKind = Exclude<PhotoStepKind, 'food'>;

type LabelPhotosStepProps = {
  photoRefs: Partial<Record<LabelKind, string | null>>;
  onCapture: (kind: LabelKind, ref: string) => void;
  errors?: Partial<Record<LabelKind, string>>;
};

// Step 2 (donation-photo-of-nutritions.png): the Nutrition Label and Ingredients List photos on one screen, each
// with its heading, helper line and a compact frame. Also used by the review page's edit modal.
export function LabelPhotosStep({ photoRefs, onCapture, errors }: LabelPhotosStepProps) {
  return (
    <View style={styles.sections}>
      {LABEL_SECTIONS.map((section) => (
        <View key={section.kind} style={styles.section}>
          <ThemedText style={styles.title}>{section.title}</ThemedText>
          <ThemedText type="small">{section.helper}</ThemedText>
          <PhotoStep
            compact
            kind={section.kind}
            photoRef={photoRefs[section.kind] ?? null}
            onCapture={(ref) => onCapture(section.kind, ref)}
            error={errors?.[section.kind]}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 22,
    lineHeight: 30,
  },
});
