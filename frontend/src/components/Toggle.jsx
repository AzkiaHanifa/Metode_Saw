function Toggle({ checked, onChange, onLabel = 'Valid', offLabel = 'Tidak Valid', label }) {
  return (
    <button
      type="button"
      className={`switch${checked ? ' switch--on' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__track"></span>
      <span className="switch__label">{checked ? onLabel : offLabel}</span>
    </button>
  );
}

export default Toggle;
