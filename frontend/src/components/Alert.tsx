import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import { icons, type IconName } from './icons'

// Background colour of each type, as in Figma.
const types = {
  info: 'bg-blue-400',
  warning: 'bg-orange-500',
  success: 'bg-green-500',
}

type AlertType = keyof typeof types

type AlertProps = {
  type: AlertType
  message: string
  icon?: IconName
  onAccept?: () => void
  onDecline?: () => void
}

export function Alert(props: AlertProps) {
  const { t } = useTranslation()
  const Icon = props.icon ? icons[props.icon] : undefined

  return (
    <div
      role="alert"
      className={`${types[props.type]} flex flex-wrap items-center gap-2 border-3 border-black px-3 py-2 font-pixel font-semibold`}
    >
      {Icon && <Icon />}
      <span className="flex-1">{props.message}</span>
      {props.onAccept && (
        <Button variant="primary" onClick={props.onAccept}>
          {t('actions.accept')}
        </Button>
      )}
      {props.onDecline && (
        <Button variant="secondary" onClick={props.onDecline}>
          {t('actions.decline')}
        </Button>
      )}
    </div>
  )
}
