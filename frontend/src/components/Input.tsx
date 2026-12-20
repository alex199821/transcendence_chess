type InputProps = {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'password'
  autoComplete?: string // tells the browser and password managers what to fill in
  hint?: string
  error?: string
  disabled?: boolean
}

export function Input(props: InputProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className={`${props.disabled ? 'text-gray-600' : ''} font-pixel font-medium`}>{props.label}</span>
      <input
        type={props.type ?? 'text'}
        autoComplete={props.autoComplete}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.value)}
        className="border-3 border-black bg-white px-4 py-2 outline-none
          focus:outline-3 focus:outline-blue-400
          disabled:border-gray-600 disabled:bg-gray-300 disabled:text-gray-600"
      />
      {props.error && <span className="self-start border-2 border-black bg-orange-500 px-2 text-sm">{props.error}</span>}
      {!props.error && props.hint && <span className="text-sm text-gray-600">{props.hint}</span>}
    </label>
  )
}
