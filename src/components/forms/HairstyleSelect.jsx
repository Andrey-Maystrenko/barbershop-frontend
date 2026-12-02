// import React from 'react';
// import Select from '../common/Select';

// const HairstyleSelect = ({ value, onChange, hairstyles = [], disabled = false }) => {
//   const options = hairstyles.map((hairstyle) => ({
//     value: hairstyle._id,
//     label: `${hairstyle.name} - $${hairstyle.price} (${hairstyle.duration} min)`,
//   }));

//   return (
//     <Select
//       label="Select Hairstyle"
//       name="hairstyleId"
//       value={value}
//       onChange={onChange}
//       options={options}
//       placeholder="-- Choose a hairstyle --"
//       required
//       disabled={disabled}
//     />
//   );
// };

// export default HairstyleSelect;

import React from 'react';
import Select from '../common/Select';
import { useLanguage } from '../../i18n/LanguageContext';

const HairstyleSelect = ({ value, onChange, hairstyles = [], disabled = false }) => {
  const { t } = useLanguage();
  const cur = t('currencySymbol');

  const options = hairstyles.map((hairstyle) => ({
    value: hairstyle._id,
    // label: `${hairstyle.name} - ${cur}${hairstyle.price} (${hairstyle.duration} min)`,
    label: `${hairstyle.name} - ${cur}${hairstyle.price} (${hairstyle.duration} ${t('minutesShort')})`,
  }));

  return (
    <Select
      label={t('selectHairstyle')}
      name="hairstyleId"
      value={value}
      onChange={onChange}
      options={options}
      placeholder={t('chooseHairstyle')}
      required
      disabled={disabled}
    />
  );
};

export default HairstyleSelect;