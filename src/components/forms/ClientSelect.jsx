// import React from 'react';
// import Select from '../common/Select';

// const ClientSelect = ({ value, onChange, clients = [], disabled = false }) => {
//   const options = clients.map((client) => ({
//     value: client._id,
//     label: `${client.firstName} ${client.lastName} - ${client.email}`,
//   }));

//   return (
//     <Select
//       label="Client"
//       name="clientId"
//       value={value}
//       onChange={onChange}
//       options={options}
//       placeholder="-- Select a client --"
//       required
//       disabled={disabled}
//     />
//   );
// };

// export default ClientSelect;

import React from 'react';
import Select from '../common/Select';
import { useLanguage } from '../../i18n/LanguageContext';

const ClientSelect = ({ value, onChange, clients = [], disabled = false }) => {
  const { t } = useLanguage();

  const options = clients.map((client) => ({
    value: client._id,
    label: `${client.firstName} ${client.lastName} - ${client.email}`,
  }));

  return (
    <Select
      label={t('client')}
      name="clientId"
      value={value}
      onChange={onChange}
      options={options}
      placeholder={t('selectClientPlaceholder')}
      required
      disabled={disabled}
    />
  );
};

export default ClientSelect;