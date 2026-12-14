import { createRef, type ComponentRef } from 'react';
import { BlurTargetView } from 'expo-blur';

// Ref partagée : posée sur le BlurTargetView de l'écran "liste des groupes"
// et utilisée par les BlurView de l'écran "Créer un groupe".
export const groupListBlurTargetRef =
  createRef<ComponentRef<typeof BlurTargetView>>();
