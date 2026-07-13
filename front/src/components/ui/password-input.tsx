import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type PasswordInputProps = ComponentProps<typeof Input>

/**
 * Password input with a show/hide toggle, composing the design-system Input.
 *
 * @param props - Forwarded to the underlying Input (except `type`, which is owned here).
 * @returns A relative wrapper around the Input plus a ghost toggle button.
 */
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false)
  const { t } = useTranslation()
  const toggle = () => setIsVisible((value) => !value)
  const label = isVisible ? t('password.hide') : t('password.show')

  return (
    <div className="relative">
      <Input
        type={isVisible ? 'text' : 'password'}
        className={cn('pr-10', className)}
        {...props}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-0 top-0 size-10"
        aria-label={label}
        onClick={toggle}
      >
        {isVisible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  )
}
