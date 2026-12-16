import type { ParseKeys } from 'i18next';
import type { ComponentProps } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Input, PasswordInput } from '@/components/ui';

type FormInputProps<T extends FieldValues> = Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChangeText' | 'onBlur' | 'error'
> & {
  control: Control<T>;
  name: Path<T>;
  password?: boolean;
};

/**
 * Text field connected to React Hook Form.
 * Zod error messages are translation keys (e.g. `validation.required`) and are translated here.
 */
export function FormInput<T extends FieldValues>({ control, name, password, ...rest }: FormInputProps<T>) {
  const { t } = useTranslation();
  const Field = password ? PasswordInput : Input;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
        <Field
          ref={ref}
          value={value ?? ''}
          onChangeText={onChange}
          onBlur={onBlur}
          error={error?.message ? t(error.message as ParseKeys) : undefined}
          {...rest}
        />
      )}
    />
  );
}
