import PropTypes from 'prop-types';

// Shared look for the /admin panel (83s: black, IBM Plex Mono, primary #f8b133).
export const FIELD =
  'px-5 py-3 text-base bg-transparent border rounded-full border-white/30 placeholder:text-white/40 focus:outline-none focus:border-primary-color';
export const CARD = 'p-5 border rounded-lg border-white/15 md:p-6';

export const Badge = ({ on = false, children }) => (
  <span
    className={`px-2 py-0.5 text-[10px] uppercase border rounded-full ${
      on
        ? 'border-primary-color text-primary-color'
        : 'border-white/20 text-white/50'
    }`}
  >
    {children}
  </span>
);

Badge.propTypes = { on: PropTypes.bool, children: PropTypes.node.isRequired };

export const StoreSelect = ({
  value,
  onChange,
  stores,
  label,
  className = 'w-full',
  ...rest
}) => (
  <select
    aria-label={label}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={`${className} ${FIELD} [&>option]:bg-[#0d0d0d]`}
    {...rest}
  >
    <option value="">{label}</option>
    {stores.map((s) => (
      <option key={s.id} value={s.id}>
        {s.name}
      </option>
    ))}
  </select>
);

StoreSelect.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  onChange: PropTypes.func.isRequired,
  stores: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  label: PropTypes.string.isRequired,
  className: PropTypes.string,
};
