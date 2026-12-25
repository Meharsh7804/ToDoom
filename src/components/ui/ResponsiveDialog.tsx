import { useMediaQuery } from '../../hooks/useMediaQuery'
import { BottomSheet } from './BottomSheet'
import { Modal, type DialogProps } from './Modal'

/**
 * Uses a BottomSheet on mobile (<768px) and a centred Modal on tablet/desktop.
 * Both share the same DialogProps API.
 */
export function ResponsiveDialog(props: DialogProps) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  return isMobile ? <BottomSheet {...props} /> : <Modal {...props} />
}
