import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useServiceContext } from '../../context/ServiceContext';
import { clientService } from '../../services/clientService';
import { materialService } from '../../services/materialService';
import { serviceService } from '../../services/serviceService';
import { operationService } from '../../services/operationService';
import { useLanguage } from '../../i18n/LanguageContext';
import ClientSelect from '../../components/forms/ClientSelect';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import './Service.css';

const Service = () => {
  const [clients, setClients] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState(null);
  const [success, setSuccess] = useState(false);
  const [barberData, setBarberData] = useState(null);
  const [hairstyleData, setHairstyleData] = useState(null);
  const [serviceId, setServiceId] = useState(null);
  const [operations, setOperations] = useState([]);
  const [selectedOperations, setSelectedOperations] = useState([]);

  const location = useLocation();
  const { serviceData, updateService, updateBarber, updateHairstyle, resetService } = useServiceContext();
  const { t } = useLanguage();

  const hasProcessedParams = useRef(false);
  const hasFetchedData = useRef(false);

  const [formData, setFormData] = useState({
    clientId: '',
    status: 'pending',
    overhead: 0,
  });

  const [materialQuantities, setMaterialQuantities] = useState({});

  // ===== Currency helper =====
  const cur = () => t('currencySymbol');

  // ===== Process URL params (runs once) =====
  useEffect(() => {
    if (hasProcessedParams.current) return;

    const params = new URLSearchParams(location.search);
    const urlServiceId = params.get('serviceId');

    // ===== CASE 1: Editing existing service =====
    if (urlServiceId) {
      console.log('📥 Loading existing service:', urlServiceId);
      setServiceId(urlServiceId);

      const loadService = async () => {
        try {
          setLoading(true);
          const response = await serviceService.getById(urlServiceId);
          console.log('✅ Service loaded:', response);

          if (!response.success) {
            throw new Error(response.message || 'Service not found');
          }

          const service = response.data;

          setBarberData({
            _id: service.barber._id,
            name: service.barber.name,
            specialization: service.barber.specialization || [],
          });

          setHairstyleData({
            _id: service.hairstyle._id,
            name: service.hairstyle.name,
            price: service.hairstyle.price,
            duration: service.hairstyle.duration,
          });

          updateBarber({
            _id: service.barber._id,
            firstName: service.barber.name.split(' ')[0],
            lastName: service.barber.name.split(' ').slice(1).join(' '),
            specialization: service.barber.specialization || [],
          });

          updateHairstyle({
            _id: service.hairstyle._id,
            name: service.hairstyle.name,
            price: service.hairstyle.price,
            duration: service.hairstyle.duration,
          });

          updateService({
            client: service.client || {},
            scheduledDate: service.scheduledDate,
            scheduledTime: service.scheduledTime,
            status: service.status,
            costs: service.costs || {},
            pricing: service.pricing || {},
            materials: service.materials || [],
            operations: service.operations || [],
          });

          setFormData({
            clientId: service.client?._id || '',
            status: service.status || 'pending',
            overhead: service.costs?.overhead || 0,
          });

          const quantities = {};
          if (service.materials && service.materials.length > 0) {
            service.materials.forEach((m) => {
              quantities[m.materialId] = m.quantityUsed;
            });
          }
          setMaterialQuantities(quantities);

          if (service.operations && service.operations.length > 0) {
            setSelectedOperations(service.operations.map((o) => o.operationId));
          }

          console.log('✅ Form pre-filled');
        } catch (err) {
          console.error('❌ Error loading service:', err);
          setError(t('failedToLoadService') + ': ' + err.message);
        } finally {
          setLoading(false);
        }
      };

      loadService();
    }

    // ===== CASE 2: Creating new service =====
    else {
      const barberId = params.get('barberId');
      const barberName = params.get('barberName');
      const barberSpecialization = params.get('barberSpecialization');
      const hairstyleId = params.get('hairstyleId');
      const hairstyleName = params.get('hairstyleName');
      const hairstylePrice = parseFloat(params.get('hairstylePrice')) || 0;
      const hairstyleDuration = parseInt(params.get('hairstyleDuration')) || 30;
      const date = params.get('date');
      const time = params.get('time');

      if (!barberId || !hairstyleId) {
        alert(t('completePreviousSteps'));
        window.close();
        window.open('/', '_blank');
        return;
      }

      setBarberData({
        _id: barberId,
        name: barberName || t('unknownBarber'),
        specialization: barberSpecialization ? barberSpecialization.split(', ') : [],
      });

      setHairstyleData({
        _id: hairstyleId,
        name: hairstyleName || t('unknownHairstyle'),
        price: hairstylePrice,
        duration: hairstyleDuration,
      });

      updateBarber({
        _id: barberId,
        firstName: barberName?.split(' ')[0] || t('unknown'),
        lastName: barberName?.split(' ').slice(1).join(' ') || '',
        specialization: barberSpecialization ? barberSpecialization.split(', ') : [],
      });

      updateHairstyle({
        _id: hairstyleId,
        name: hairstyleName || t('unknownHairstyle'),
        price: hairstylePrice,
        duration: hairstyleDuration,
      });

      if (date) updateService({ scheduledDate: date });
      if (time) updateService({ scheduledTime: time });
    }

    hasProcessedParams.current = true;
  }, [location.search, updateBarber, updateHairstyle, updateService]);

  // ===== Fetch clients, materials, operations (runs once) =====
  useEffect(() => {
    if (hasFetchedData.current) return;
    if (!barberData || !hairstyleData) return;

    console.log('🔄 Service page: Starting data fetch...');
    hasFetchedData.current = true;

    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');
        console.log('🔍 Service page: Fetching clients and materials...');

        const [clientsRes, materialsRes, operationsRes] = await Promise.all([
          clientService.getAll(),
          materialService.getAll(),
          operationService.getAll(),
        ]);

        if (clientsRes.success) setClients(clientsRes.data);
        if (materialsRes.success) setMaterials(materialsRes.data);
        if (operationsRes.success) setOperations(operationsRes.data);

        if (!clientsRes.success || !materialsRes.success || !operationsRes.success) {
          setError(t('failedToLoadData'));
        }
      } catch (err) {
        console.error('❌ Service page error:', err);
        setError(`${t('errorLoadingData')}: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [barberData, hairstyleData]);

  // ===== Calculate material total cost =====
  const calculateMaterialTotalCost = () => {
    let total = 0;
    Object.keys(materialQuantities).forEach((materialId) => {
      const quantity = materialQuantities[materialId];
      const numQuantity = parseFloat(quantity);
      if (quantity !== '' && !isNaN(numQuantity) && numQuantity > 0) {
        const material = materials.find((m) => m._id === materialId);
        if (material) {
          total += numQuantity * material.price;
        }
      }
    });
    return total;
  };

  const calculateOperationsTotalCost = () => {
    let total = 0;
    selectedOperations.forEach((opId) => {
      const operation = operations.find((o) => o._id === opId);
      if (operation) {
        total += operation.price;
      }
    });
    return total;
  };

  // ===== Handlers =====
  const handleClientChange = (e) => {
    const clientId = e.target.value;
    setFormData((prev) => ({ ...prev, clientId }));
    const client = clients.find((c) => c._id === clientId);
    if (client) {
      updateService({
        client: {
          _id: client._id,
          name: `${client.firstName} ${client.lastName}`,
          email: client.email,
          phone: client.phone,
        },
      });
    }
  };

  const handleMaterialQuantityChange = (materialId, value) => {
    setMaterialQuantities((prev) => ({
      ...prev,
      [materialId]: value,
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === 'overhead') {
      updateService({
        costs: {
          ...serviceData.service.costs,
          overhead: parseFloat(value) || 0,
        },
      });
    }

    if (name === 'status') {
      updateService({
        status: value,
      });
    }
  };

  const handleOperationChange = (operationId) => {
    setSelectedOperations((prev) =>
      prev.includes(operationId)
        ? prev.filter((id) => id !== operationId)
        : [...prev, operationId]
    );
  };

  // ===== Submit =====
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setValidationErrors(null);

    try {
      if (!formData.clientId) {
        setError(t('pleaseSelectClient'));
        setSubmitting(false);
        return;
      }

      const selectedMaterials = [];
      Object.keys(materialQuantities).forEach((materialId) => {
        const quantity = materialQuantities[materialId];
        const numQuantity = parseFloat(quantity);
        if (quantity !== '' && !isNaN(numQuantity) && numQuantity > 0) {
          selectedMaterials.push({
            materialId: materialId,
            quantityUsed: numQuantity,
          });
        }
      });

      const servicePayload = {
        client: {
          _id: serviceData.service.client._id,
          name: serviceData.service.client.name,
          email: serviceData.service.client.email,
          phone: serviceData.service.client.phone,
        },
        barber: {
          _id: serviceData.barber._id,
        },
        hairstyle: {
          _id: serviceData.hairstyle._id,
        },
        operations: selectedOperations.map((opId) => ({ operationId: opId })),
        materials: selectedMaterials,
        scheduledDate: serviceData.service.scheduledDate,
        scheduledTime: serviceData.service.scheduledTime,
        pricing: {
          basePrice: serviceData.hairstyle.price || 0,
          totalPrice: serviceData.hairstyle.price || 0,
          discount: 0,
          additionalCharges: [],
          paymentMethod: 'cash',
          paymentStatus: 'pending',
          tip: 0,
        },
        costs: {
          barber: 0,
          overhead: parseFloat(formData.overhead) || 0,
          additional: [],
        },
        status: formData.status,
        notes: {
          client: '',
          barber: '',
          internal: '',
        },
      };

      const currentOperationsCost = selectedOperations.reduce((sum, opId) => {
        const op = operations.find((o) => o._id === opId);
        return sum + (op ? op.price : 0);
      }, 0);
      servicePayload.costs.barber = currentOperationsCost / 2;

      console.log('📤 Sending service payload:', servicePayload);

      let response;
      if (serviceId) {
        console.log('📝 Updating service:', serviceId);
        response = await serviceService.update(serviceId, servicePayload);
      } else {
        console.log('🆕 Creating new service');
        response = await serviceService.create(servicePayload);
      }

      if (response.success) {
        setValidationErrors(null);
        setSuccess(true);
        setTimeout(() => {
          resetService();
          window.close();
        }, 2000);
      } else {
        setError(response.message || t('failedToSaveService'));
      }
    } catch (err) {
      console.error('❌ Error saving service:', err);

      const responseData = err.response?.data;
      const baseMessage = responseData?.message || t('errorSavingService');
      const detailedErrors = responseData?.errors;

      setError(baseMessage);

      if (detailedErrors && detailedErrors.length > 0) {
        setValidationErrors(detailedErrors);
      } else {
        setValidationErrors(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ===== Navigation =====
  const goBackToBarber = () => {
    const params = new URLSearchParams({
      barberId: serviceData.barber._id || '',
      barberName: serviceData.barber.name || '',
      barberSpecialization: serviceData.barber.specialization?.join(', ') || '',
      date: serviceData.service.scheduledDate || '',
      time: serviceData.service.scheduledTime || '',
    });
    window.close();
    window.open(`/barber?${params.toString()}`, '_blank');
  };

  // ===== Render =====
  if (!barberData || !hairstyleData) {
    return null;
  }

  if (loading) {
    return (
      <div className="page-container">
        <h1>📋 {t('completeService')}</h1>
        <Loader message={t('loading')} />
      </div>
    );
  }

  if (success) {
    return (
      <div className="page-container">
        <div className="success-container">
          <h2>
            ✅ {serviceId ? t('serviceUpdated') : t('serviceCreated')}
          </h2>
          <p>{t('closingWindow')}</p>
        </div>
      </div>
    );
  }

  // ===== Calculated values =====
  const currentMaterialCost = calculateMaterialTotalCost();
  const currentHairstylePrice = hairstyleData?.price || 0;
  const currentOverhead = parseFloat(formData.overhead) || 0;
  const currentOperationsCost = calculateOperationsTotalCost();

  return (
    <div className="page-container">
      <h1>{serviceId ? `✏️ ${t('editService')}` : `📋 ${t('completeService')}`}</h1>
      <p className="subtitle">
        {t('completeServiceDetailsFor')} <strong>{barberData.name}</strong> -{' '}
        <strong>{hairstyleData.name}</strong>
      </p>

      <Card title={t('serviceSummary')}>
        <div className="summary-grid">
          <div className="summary-item">
            <span className="label">👤 {t('barber')}:</span>
            <span className="value">{barberData.name}</span>
          </div>
          <div className="summary-item">
            <span className="label">💇 {t('hairstyle')}:</span>
            <span className="value">
              {hairstyleData.name} ({cur()}{hairstyleData.price})
            </span>
          </div>
          <div className="summary-item">
            <span className="label">📅 {t('date')}:</span>
            <span className="value">{serviceData.service.scheduledDate}</span>
          </div>
          <div className="summary-item">
            <span className="label">⏰ {t('time')}:</span>
            <span className="value">{serviceData.service.scheduledTime}</span>
          </div>
        </div>
      </Card>

      <form onSubmit={handleSubmit}>
        <Card title={t('clientAndStatus')}>
          <ClientSelect
            value={formData.clientId}
            onChange={handleClientChange}
            clients={clients}
          />

          <Select
            label={t('status')}
            name="status"
            value={formData.status}
            onChange={handleInputChange}
            options={[
              { value: 'pending', label: t('statusPending') },
              { value: 'in-progress', label: t('statusInProgress') },
              { value: 'completed', label: t('statusCompleted') },
              { value: 'cancelled', label: t('statusCancelled') },
            ]}
          />
        </Card>

        <Card title={t('costs')}>
          <div className="cost-row">
            <div className="cost-display">
              <label>{t('hairstylePrice')}</label>
              <div className="cost-value">{cur()}{currentHairstylePrice.toFixed(2)}</div>
            </div>
            <div className="cost-display">
              <label>{t('operationsCost')}</label>
              <div className="cost-value">{cur()}{currentOperationsCost.toFixed(2)}</div>
            </div>
            <div className="cost-display">
              <label>{t('materialsCost')}</label>
              <div className="cost-value">{cur()}{currentMaterialCost.toFixed(2)}</div>
            </div>
            <div className="cost-display">
              <label>{t('barberCost')} ({t('autoCalculated')})</label>
              <div className="cost-value barber-cost">
                {cur()}{(currentOperationsCost / 2).toFixed(2)}
              </div>
            </div>
          </div>

          <div className="cost-row">
            <Input
              label={t('overheadCost')}
              name="overhead"
              type="number"
              value={formData.overhead}
              onChange={handleInputChange}
              min="0"
              step="0.01"
              placeholder={t('placeholderOverhead')}
            />
            
          </div>

          <div className="cost-summary">
            <div className="cost-row-summary">
              <span>{t('operations')}:</span>
              <span>{cur()}{currentOperationsCost.toFixed(2)}</span>
            </div>
            <div className="cost-row-summary">
              <span>+ {t('materials')}:</span>
              <span>{cur()}{currentMaterialCost.toFixed(2)}</span>
            </div>
            <div className="cost-row-summary">
              <span>+ {t('overhead')}:</span>
              <span>{cur()}{currentOverhead.toFixed(2)}</span>
            </div>
            <div className="cost-row-summary divider">
              <span>= {t('total')}:</span>
              <span>{cur()}{(currentOperationsCost + currentMaterialCost + currentOverhead).toFixed(2)}</span>
            </div>
          </div>
        </Card>

        <Card title={t('operations')}>
          <p className="hint">{t('enterOperations')}</p>
          <div className="operations-list">
            {operations.map((operation) => (
              <div key={operation._id} className="operation-item">
                {/* <span className="operation-name">
                  {operation.name} ({cur()}{operation.price}) - {operation.duration}min
                </span> */}
                <span className="operation-name">
  {operation.name} ({cur()}{operation.price}) - {operation.duration} {t('minutesShort')}
</span>
                <input
                  type="checkbox"
                  className="operation-checkbox"
                  checked={selectedOperations.includes(operation._id)}
                  onChange={() => handleOperationChange(operation._id)}
                />
              </div>
            ))}
          </div>

          {selectedOperations.length > 0 && (
            <div className="selected-operations">
              <h4>{t('selectedOperations')}:</h4>
              {selectedOperations.map((opId) => {
                const op = operations.find((o) => o._id === opId);
                if (!op) return null;
                return (
                  <div key={opId} className="selected-operation">
                    {/* <span>
                      {op.name} - {cur()}{op.price} ({op.duration}min)
                    </span> */}
                    <span>
  {op.name} - {cur()}{op.price} ({op.duration} {t('minutesShort')})
</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title={t('materialsUsed')}>
          <p className="hint">{t('enterMaterials')}</p>

          <div className="materials-list">
            {materials.map((material) => (
              <div key={material._id} className="material-item">
                {/* <span className="material-name">
                  {material.name} ({cur()}{material.price}/{material.unit}) - {t('available')}: {material.quantity}
                </span> */}
                <span className="material-name">
  {material.name} ({cur()}{material.price}/{t(`unit_${material.unit}`)}) - {t('available')}: {material.quantity}
</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="material-quantity"
                  placeholder={t('qty')}
                  value={materialQuantities[material._id] || ''}
                  onChange={(e) => handleMaterialQuantityChange(material._id, e.target.value)}
                />
              </div>
            ))}
          </div>

          {Object.keys(materialQuantities).filter(id => {
            const qty = materialQuantities[id];
            return qty !== '' && parseFloat(qty) > 0;
          }).length > 0 && (
            <div className="selected-materials">
              <h4>{t('materialsToBeUsed')}:</h4>
              {Object.keys(materialQuantities).map((materialId) => {
                const quantity = materialQuantities[materialId];
                const numQuantity = parseFloat(quantity);
                if (quantity === '' || isNaN(numQuantity) || numQuantity <= 0) return null;
                const material = materials.find((m) => m._id === materialId);
                if (!material) return null;
                return (
                  <div key={materialId} className="selected-material">
                    {/* <span>
                      {material.name} - {numQuantity} {material.unit} ({cur()}{(numQuantity * material.price).toFixed(2)})
                    </span> */}
                    <span>
  {material.name} - {numQuantity} {t(`unit_${material.unit}`)} ({cur()}{(numQuantity * material.price).toFixed(2)})
</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {error && (
          <div className="error-message">
            <div className="error-message-title">{error}</div>
            {validationErrors && validationErrors.length > 0 && (
              <ul className="error-details">
                {validationErrors.map((err, idx) => (
                  <li key={idx} className="error-detail-item">
                    <strong>{err.name || t('unknownMaterial')}:</strong>{' '}
                    {t('required')} {err.required}, {t('available')} {err.available}
                    {err.reason && <span className="error-reason"> — {err.reason}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="button-group">
          <Button type="button" variant="secondary" onClick={goBackToBarber}>
            ← {t('backToBarber')}
          </Button>
          <Button type="submit" variant="success" disabled={submitting}>
            {submitting
              ? (serviceId ? t('saving') : t('creating'))
              : (serviceId ? `💾 ${t('saveChanges')}` : `✅ ${t('createService')}`)}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default Service;


// import React, { useState, useEffect, useRef } from 'react';
// import { useLocation } from 'react-router-dom';
// import { useServiceContext } from '../../context/ServiceContext';
// import { clientService } from '../../services/clientService';
// import { materialService } from '../../services/materialService';
// import { serviceService } from '../../services/serviceService';
// import { operationService } from '../../services/operationService';
// import ClientSelect from '../../components/forms/ClientSelect';
// import Input from '../../components/common/Input';
// import Select from '../../components/common/Select';
// import Button from '../../components/common/Button';
// import Card from '../../components/common/Card';
// import Loader from '../../components/common/Loader';
// import './Service.css';

// const Service = () => {
//   const [clients, setClients] = useState([]);
//   const [materials, setMaterials] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [submitting, setSubmitting] = useState(false);
//   const [error, setError] = useState('');
//   const [validationErrors, setValidationErrors] = useState(null);
//   const [success, setSuccess] = useState(false);
//   const [barberData, setBarberData] = useState(null);
//   const [hairstyleData, setHairstyleData] = useState(null);
//   const [serviceId, setServiceId] = useState(null);
//   const [operations, setOperations] = useState([]);           // all available operations
//   const [selectedOperations, setSelectedOperations] = useState([]); // array of selected operation IDs

//   const location = useLocation();
//   const { serviceData, updateService, updateBarber, updateHairstyle, resetService } = useServiceContext();

//   const hasProcessedParams = useRef(false);
//   const hasFetchedData = useRef(false);

//   const [formData, setFormData] = useState({
//     clientId: '',
//     status: 'pending',
//     overhead: 0,
//   });

//   // ===== MATERIAL QUANTITIES (UI state only) =====
//   const [materialQuantities, setMaterialQuantities] = useState({});

//   // // ===== Process URL params (runs once) =====
//   // useEffect(() => {
//   //   if (hasProcessedParams.current) return;

//   //   const params = new URLSearchParams(location.search);
//   //   const barberId = params.get('barberId');
//   //   const barberName = params.get('barberName');
//   //   const barberSpecialization = params.get('barberSpecialization');
//   //   const hairstyleId = params.get('hairstyleId');
//   //   const hairstyleName = params.get('hairstyleName');
//   //   const hairstylePrice = parseFloat(params.get('hairstylePrice')) || 0;
//   //   const hairstyleDuration = parseInt(params.get('hairstyleDuration')) || 30;
//   //   const date = params.get('date');
//   //   const time = params.get('time');

//   //   console.log('📥 Service page URL params:', { barberId, hairstyleId, date, time });

//   //   if (!barberId || !hairstyleId) {
//   //     alert('Please complete previous steps first');
//   //     window.close();
//   //     window.open('/', '_blank');
//   //     return;
//   //   }

//   //   const barber = {
//   //     _id: barberId,
//   //     name: barberName || 'Unknown Barber',
//   //     specialization: barberSpecialization ? barberSpecialization.split(', ') : [],
//   //   };
//   //   setBarberData(barber);

//   //   const hairstyle = {
//   //     _id: hairstyleId,
//   //     name: hairstyleName || 'Unknown Hairstyle',
//   //     price: hairstylePrice,
//   //     duration: hairstyleDuration,
//   //   };
//   //   setHairstyleData(hairstyle);

//   //   updateBarber({
//   //     _id: barberId,
//   //     firstName: barberName?.split(' ')[0] || 'Unknown',
//   //     lastName: barberName?.split(' ').slice(1).join(' ') || 'Barber',
//   //     specialization: barberSpecialization ? barberSpecialization.split(', ') : [],
//   //   });

//   //   updateHairstyle({
//   //     _id: hairstyleId,
//   //     name: hairstyleName || 'Unknown Hairstyle',
//   //     price: hairstylePrice,
//   //     duration: hairstyleDuration,
//   //   });

//   //   if (date) updateService({ scheduledDate: date });
//   //   if (time) updateService({ scheduledTime: time });

//   //   hasProcessedParams.current = true;
//   // }, [location.search, updateBarber, updateHairstyle, updateService]);

// // ===== Process URL params (runs once) =====
// useEffect(() => {
//   if (hasProcessedParams.current) return;

//   const params = new URLSearchParams(location.search);
//   const urlServiceId = params.get('serviceId');

//   // ===== CASE 1: Editing existing service (serviceId in URL) =====
//   if (urlServiceId) {
//     console.log('📥 Loading existing service:', urlServiceId);
//     setServiceId(urlServiceId);

//     const loadService = async () => {
//       try {
//         setLoading(true);
//         const response = await serviceService.getById(urlServiceId);
//         console.log('✅ Service loaded:', response);

//         if (!response.success) {
//           throw new Error(response.message || 'Service not found');
//         }

//         const service = response.data;

//         // Populate local state
//         setBarberData({
//           _id: service.barber._id,
//           name: service.barber.name,
//           specialization: service.barber.specialization || [],
//         });

//         setHairstyleData({
//           _id: service.hairstyle._id,
//           name: service.hairstyle.name,
//           price: service.hairstyle.price,
//           duration: service.hairstyle.duration,
//         });

//         // Update context so other logic (like costs) works
//         updateBarber({
//           _id: service.barber._id,
//           firstName: service.barber.name.split(' ')[0],
//           lastName: service.barber.name.split(' ').slice(1).join(' '),
//           specialization: service.barber.specialization || [],
//         });

//         updateHairstyle({
//           _id: service.hairstyle._id,
//           name: service.hairstyle.name,
//           price: service.hairstyle.price,
//           duration: service.hairstyle.duration,
//         });

//         updateService({
//           client: service.client || {},
//           scheduledDate: service.scheduledDate,
//           scheduledTime: service.scheduledTime,
//           status: service.status,
//           costs: service.costs || {},
//           pricing: service.pricing || {},
//           materials: service.materials || [],
//           operations: service.operations || [],
//         });

//         // Pre-fill the formData
//         setFormData({
//           clientId: service.client?._id || '',
//           status: service.status || 'pending',
//           overhead: service.costs?.overhead || 0,
//         });

//         // Pre-fill material quantities
//         const quantities = {};
//         if (service.materials && service.materials.length > 0) {
//           service.materials.forEach((m) => {
//             quantities[m.materialId] = m.quantityUsed;
//           });
//         }
//         setMaterialQuantities(quantities);

//         // Pre-fill selected operations
//         if (service.operations && service.operations.length > 0) {
//           setSelectedOperations(service.operations.map((o) => o.operationId));
//         }

//         console.log('✅ Form pre-filled');
//       } catch (err) {
//         console.error('❌ Error loading service:', err);
//         setError('Failed to load service: ' + err.message);
//       } finally {
//         setLoading(false);
//       }
//     };

//     loadService();
//   }

//   // ===== CASE 2: Creating new service (barberId + hairstyleId in URL) =====
//   else {
//     const barberId = params.get('barberId');
//     const barberName = params.get('barberName');
//     const barberSpecialization = params.get('barberSpecialization');
//     const hairstyleId = params.get('hairstyleId');
//     const hairstyleName = params.get('hairstyleName');
//     const hairstylePrice = parseFloat(params.get('hairstylePrice')) || 0;
//     const hairstyleDuration = parseInt(params.get('hairstyleDuration')) || 30;
//     const date = params.get('date');
//     const time = params.get('time');

//     if (!barberId || !hairstyleId) {
//       alert('Please complete previous steps first');
//       window.close();
//       window.open('/', '_blank');
//       return;
//     }

//     setBarberData({
//       _id: barberId,
//       name: barberName || 'Unknown Barber',
//       specialization: barberSpecialization ? barberSpecialization.split(', ') : [],
//     });

//     setHairstyleData({
//       _id: hairstyleId,
//       name: hairstyleName || 'Unknown Hairstyle',
//       price: hairstylePrice,
//       duration: hairstyleDuration,
//     });

//     updateBarber({
//       _id: barberId,
//       firstName: barberName?.split(' ')[0] || 'Unknown',
//       lastName: barberName?.split(' ').slice(1).join(' ') || 'Barber',
//       specialization: barberSpecialization ? barberSpecialization.split(', ') : [],
//     });

//     updateHairstyle({
//       _id: hairstyleId,
//       name: hairstyleName || 'Unknown Hairstyle',
//       price: hairstylePrice,
//       duration: hairstyleDuration,
//     });

//     if (date) updateService({ scheduledDate: date });
//     if (time) updateService({ scheduledTime: time });
//   }

//   hasProcessedParams.current = true;
// }, [location.search, updateBarber, updateHairstyle, updateService]);

//   // ===== Fetch clients and materials (runs once) =====
//   useEffect(() => {
//     if (hasFetchedData.current) return;
//     if (!barberData || !hairstyleData) return;

//     console.log('🔄 Service page: Starting data fetch...');
//     hasFetchedData.current = true;

//     const fetchData = async () => {
//       try {
//         setLoading(true);
//         setError('');
//         console.log('🔍 Service page: Fetching clients and materials...');
        
//         const [clientsRes, materialsRes, operationsRes] = await Promise.all([
//           clientService.getAll(),
//           materialService.getAll(),
//           operationService.getAll(),
//         ]);

//         console.log('📦 Clients response:', clientsRes);
//         console.log('📦 Materials response:', materialsRes);

//         if (clientsRes.success) setClients(clientsRes.data);
//         if (materialsRes.success) setMaterials(materialsRes.data);
//         if (operationsRes.success) setOperations(operationsRes.data);
        
//         if (!clientsRes.success || !materialsRes.success || !operationsRes.success) {
//           setError('Failed to load data');
//         }
//       } catch (err) {
//         console.error('❌ Service page error:', err);
//         setError(`Error loading data: ${err.message}`);
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchData();
//   }, [barberData, hairstyleData]);

//   // ===== Calculate material total cost =====
//   const calculateMaterialTotalCost = () => {
//     let total = 0;
//     Object.keys(materialQuantities).forEach((materialId) => {
//       const quantity = materialQuantities[materialId];
//       const numQuantity = parseFloat(quantity);
//       if (quantity !== '' && !isNaN(numQuantity) && numQuantity > 0) {
//         const material = materials.find((m) => m._id === materialId);
//         if (material) {
//           total += numQuantity * material.price;
//         }
//       }
//     });
//     return total;
//   };

//   const calculateOperationsTotalCost = () => {
//     let total = 0;
//     // console.log("selectedOperations", selectedOperations)
//     selectedOperations.forEach((opId) => {
//       const operation = operations.find((o) => o._id === opId);
//       if (operation) {
//         total += operation.price;
//       }
//     })
//     return total;
//   }

//   // ===== Calculate barber cost automatically =====
//   // const calculateBarberCost = () => {
//   //   const hairstylePrice = hairstyleData?.price || 0;
//   //   const materialCost = calculateMaterialTotalCost();
//   //   const overhead = parseFloat(formData.overhead) || 0;
//   //   // const result = (hairstylePrice - materialCost - overhead) / 2;
//   //   const result = hairstylePrice / 2;
//   //   return result > 0 ? result : 0;
//   // };

//   // ===== Handlers =====
//   const handleClientChange = (e) => {
//     const clientId = e.target.value;
//     setFormData((prev) => ({ ...prev, clientId }));
//     const client = clients.find((c) => c._id === clientId);
//     if (client) {
//       updateService({
//         client: {
//           _id: client._id,
//           name: `${client.firstName} ${client.lastName}`,
//           email: client.email,
//           phone: client.phone,
//         },
//       });
//     }
//   };

//   // ===== Material quantity change - JUST UPDATES UI STATE =====
//   const handleMaterialQuantityChange = (materialId, value) => {
//     setMaterialQuantities((prev) => ({
//       ...prev,
//       [materialId]: value,
//     }));
//   };

//   const handleInputChange = (e) => {
//     const { name, value } = e.target;
//     setFormData((prev) => ({ ...prev, [name]: value }));

//     if (name === 'overhead') {
//       updateService({
//         costs: {
//           ...serviceData.service.costs,
//           overhead: parseFloat(value) || 0,
//         },
//       });
//     }

//     if (name === 'status') {
//       updateService({
//         status: value,
//       });
//     }
//   };

//   const handleOperationChange = (operationId) => {
//   setSelectedOperations((prev) =>
//     prev.includes(operationId)
//       ? prev.filter((id) => id !== operationId)
//       : [...prev, operationId]
//   );
// };

//   // // ===== Submit =====
//   // const handleSubmit = async (e) => {
//   //   e.preventDefault();
//   //   setSubmitting(true);
//   //   setError('');

//   //   try {
//   //     if (!formData.clientId) {
//   //       setError('Please select a client');
//   //       setSubmitting(false);
//   //       return;
//   //     }

//   //     // ===== BUILD MATERIALS LIST FROM UI STATE =====
//   //     const selectedMaterials = [];
//   //     let totalMaterialCost = 0;

//   //     Object.keys(materialQuantities).forEach((materialId) => {
//   //       const quantity = materialQuantities[materialId];
//   //       const numQuantity = parseFloat(quantity);
        
//   //       if (quantity !== '' && !isNaN(numQuantity) && numQuantity > 0) {
//   //         const material = materials.find((m) => m._id === materialId);
//   //         if (material) {
//   //           const totalCost = numQuantity * material.price;
//   //           totalMaterialCost += totalCost;
//   //           selectedMaterials.push({
//   //             materialId: material._id,
//   //             name: material.name,
//   //             quantityUsed: numQuantity,
//   //             unit: material.unit,
//   //             costPerUnit: material.price,
//   //             totalCost: totalCost,
//   //           });
//   //         }
//   //       }
//   //     });

//   //     // if (selectedMaterials.length === 0) {
//   //     //   setError('Please select at least one material with quantity > 0');
//   //     //   setSubmitting(false);
//   //     //   return;
//   //     // }

//   //     // ===== CALCULATE BARBER COST =====
//   //     const hairstylePrice = hairstyleData?.price || 0;
//   //     const overhead = parseFloat(formData.overhead) || 0;
//   //     // const barberCost = (hairstylePrice - totalMaterialCost - overhead) / 2;
//   //     // const barberCost = hairstylePrice / 2;
//   //     const barberCost = currentOperationsCost / 2;
      
//   //     // Update service with costs
//   //     updateService({
//   //       costs: {
//   //         ...serviceData.service.costs,
//   //         materials: totalMaterialCost,
//   //         barber: barberCost > 0 ? barberCost : 0,
//   //         overhead: overhead,
//   //       },
//   //     });

//   //     const servicePayload = {
//   //       client: {
//   //         _id: serviceData.service.client._id,
//   //         name: serviceData.service.client.name,
//   //         email: serviceData.service.client.email,
//   //         phone: serviceData.service.client.phone,
//   //       },
//   //       barber: {
//   //         _id: serviceData.barber._id,
//   //       },
//   //       hairstyle: {
//   //         _id: serviceData.hairstyle._id,
//   //       },
//   //       operations: selectedOperations.map((opId) => ({ operationId: opId })),
//   //       materials: selectedMaterials.map((m) => ({
//   //         materialId: m.materialId,
//   //         quantityUsed: m.quantityUsed,
//   //       })),
//   //       scheduledDate: serviceData.service.scheduledDate,
//   //       scheduledTime: serviceData.service.scheduledTime,
//   //       pricing: {
//   //         basePrice: serviceData.hairstyle.price || 0,
//   //         discount: 0,
//   //         additionalCharges: [],
//   //         paymentMethod: 'cash',
//   //         paymentStatus: 'pending',
//   //         tip: 0,
//   //       },
//   //       costs: {
//   //         barber: barberCost > 0 ? barberCost : 0,
//   //         overhead: overhead,
//   //         additional: [],
//   //       },
//   //       status: formData.status,
//   //       notes: {
//   //         client: '',
//   //         barber: '',
//   //         internal: '',
//   //       },
//   //     };

//   //     console.log('📤 Sending service payload:', servicePayload);

//   //     const response = await serviceService.create(servicePayload);

//   //     if (response.success) {
//   //       setSuccess(true);
//   //       setTimeout(() => {
//   //         resetService();
//   //         window.close();
//   //         window.open('/', '_blank');
//   //       }, 3000);
//   //     } else {
//   //       setError(response.message || 'Failed to create service');
//   //     }
//   //   } catch (err) {
//   //     console.error('❌ Error creating service:', err);
//   //     setError(err.response?.data?.message || 'Error creating service');
//   //   } finally {
//   //     setSubmitting(false);
//   //   }
//   // };

//  // ===== Submit =====
// const handleSubmit = async (e) => {
//   e.preventDefault();
//   setSubmitting(true);
//   setError('');
//   setValidationErrors(null);

//   try {
//     if (!formData.clientId) {
//       setError('Please select a client');
//       setSubmitting(false);
//       return;
//     }

//     // ===== BUILD MATERIALS ARRAY (IDs + quantities only) =====
//     const selectedMaterials = [];
//     Object.keys(materialQuantities).forEach((materialId) => {
//       const quantity = materialQuantities[materialId];
//       const numQuantity = parseFloat(quantity);
//       if (quantity !== '' && !isNaN(numQuantity) && numQuantity > 0) {
//         selectedMaterials.push({
//           materialId: materialId,
//           quantityUsed: numQuantity,
//         });
//       }
//     });

//     // ===== BUILD SERVICE PAYLOAD (IDs only for sub-docs) =====
//     const servicePayload = {
//       client: {
//         _id: serviceData.service.client._id,
//         name: serviceData.service.client.name,
//         email: serviceData.service.client.email,
//         phone: serviceData.service.client.phone,
//       },
//       barber: {
//         _id: serviceData.barber._id,
//       },
//       hairstyle: {
//         _id: serviceData.hairstyle._id,
//       },
//       operations: selectedOperations.map((opId) => ({ operationId: opId })),
//       materials: selectedMaterials,
//       scheduledDate: serviceData.service.scheduledDate,
//       scheduledTime: serviceData.service.scheduledTime,
//       pricing: {
//         basePrice: serviceData.hairstyle.price || 0,
//         totalPrice: serviceData.hairstyle.price || 0,
//         discount: 0,
//         additionalCharges: [],
//         paymentMethod: 'cash',
//         paymentStatus: 'pending',
//         tip: 0,
//       },
//       costs: {
//         barber: 0,      // backend recalculates below or use currentOperationsCost/2
//         overhead: parseFloat(formData.overhead) || 0,
//         additional: [],
//       },
//       status: formData.status,
//       notes: {
//         client: '',
//         barber: '',
//         internal: '',
//       },
//     };

//     // ===== CALCULATE BARBER COST FRONTEND SIDE (per your formula) =====
//     const currentOperationsCost = selectedOperations.reduce((sum, opId) => {
//       const op = operations.find((o) => o._id === opId);
//       return sum + (op ? op.price : 0);
//     }, 0);
//     servicePayload.costs.barber = currentOperationsCost / 2;

//     console.log('📤 Sending service payload:', servicePayload);

//     // ===== UPDATE OR CREATE =====
//     let response;
//     if (serviceId) {
//       console.log('📝 Updating service:', serviceId);
//       response = await serviceService.update(serviceId, servicePayload);
//     } else {
//       console.log('🆕 Creating new service');
//       response = await serviceService.create(servicePayload);
//     }

//     if (response.success) {
//       setValidationErrors(null);
//       setSuccess(true);
//       setTimeout(() => {
//         resetService();
//         window.close();
//       }, 2000);
//     } else {
//       setError(response.message || 'Failed to save service');
//     }
//   // } catch (err) {
//   //   console.error('❌ Error saving service:', err);
//   //   setError(err.response?.data?.message || 'Error saving service');
//   // } finally {
//   //   setSubmitting(false);
//   // }
//  } catch (err) {
//   console.error('❌ Error saving service:', err);

//   const responseData = err.response?.data;
//   const baseMessage = responseData?.message || 'Error saving service';
//   const detailedErrors = responseData?.errors;

//   // Store both the summary and the details
//   setError(baseMessage);

//   if (detailedErrors && detailedErrors.length > 0) {
//     setValidationErrors(detailedErrors);
//   } else {
//     setValidationErrors(null);
//   }
// } finally {
//   setSubmitting(false);
// }
// };

//   // ===== Navigation =====
//   const goBackToBarber = () => {
//     const params = new URLSearchParams({
//       barberId: serviceData.barber._id || '',
//       barberName: serviceData.barber.name || '',
//       barberSpecialization: serviceData.barber.specialization?.join(', ') || '',
//       date: serviceData.service.scheduledDate || '',
//       time: serviceData.service.scheduledTime || '',
//     });
//     window.close();
//     window.open(`/barber?${params.toString()}`, '_blank');
//   };

//   // ===== Render =====
//   if (!barberData || !hairstyleData) {
//     return null;
//   }

//   if (loading) {
//     return (
//       <div className="page-container">
//         <h1>📋 Complete Service</h1>
//         <Loader message="Loading..." />
//       </div>
//     );
//   }

//   // if (success) {
//   //   return (
//   //     <div className="page-container">
//   //       <div className="success-container">
//   //         <h2>✅ Service Created Successfully!</h2>
//   //         <p>Redirecting to Calendar...</p>
//   //       </div>
//   //     </div>
//   //   );
//   // }

// if (success) {
//   return (
//     <div className="page-container">
//       <div className="success-container">
//         <h2>✅ Service {serviceId ? 'Updated' : 'Created'} Successfully!</h2>
//         <p>Closing window...</p>
//       </div>
//     </div>
//   );
// }

//   // ===== Calculate current values for display =====
//   const currentMaterialCost = calculateMaterialTotalCost();
//   // const currentBarberCost = calculateBarberCost();
//   const currentHairstylePrice = hairstyleData?.price || 0;
//   const currentOverhead = parseFloat(formData.overhead) || 0;
//   const currentOperationsCost = calculateOperationsTotalCost();
//   console.log("📦 Current Operations Cost:", currentOperationsCost);
//   // const shopProfit = currentHairstylePrice - currentMaterialCost - currentOverhead - currentBarberCost;
//   // const shopProfit = currentBarberCost;

//   return (
//     <div className="page-container">
//       {/* <h1>📋 Complete Service</h1> */}
//       <h1>{serviceId ? '✏️ Edit Service' : '📋 Complete Service'}</h1>
//       <p className="subtitle">
//         Complete the service details for <strong>{barberData.name}</strong> -{' '}
//         <strong>{hairstyleData.name}</strong>
//       </p>

//       <Card title="Service Summary">
//         <div className="summary-grid">
//           <div className="summary-item">
//             <span className="label">👤 Barber:</span>
//             <span className="value">{barberData.name}</span>
//           </div>
//           <div className="summary-item">
//             <span className="label">💇 Hairstyle:</span>
//             <span className="value">
//               {hairstyleData.name} (${hairstyleData.price})
//             </span>
//           </div>
//           <div className="summary-item">
//             <span className="label">📅 Date:</span>
//             <span className="value">{serviceData.service.scheduledDate}</span>
//           </div>
//           <div className="summary-item">
//             <span className="label">⏰ Time:</span>
//             <span className="value">{serviceData.service.scheduledTime}</span>
//           </div>
//         </div>
//       </Card>

//       <form onSubmit={handleSubmit}>
//         <Card title="Client & Status">
//           <ClientSelect
//             value={formData.clientId}
//             onChange={handleClientChange}
//             clients={clients}
//           />

//           <Select
//             label="Status"
//             name="status"
//             value={formData.status}
//             onChange={handleInputChange}
//             options={[
//               { value: 'pending', label: 'Pending' },
//               { value: 'in-progress', label: 'In Progress' },
//               { value: 'completed', label: 'Completed' },
//               { value: 'cancelled', label: 'Cancelled' },
//             ]}
//           />
//         </Card>

//         <Card title="Costs">
//           <div className="cost-row">
//             <div className="cost-display">
//               <label>Hairstyle Price</label>
//               <div className="cost-value">${currentHairstylePrice.toFixed(2)}</div>
//             </div>
//             <div className="cost-display">
//               <label>Operations Cost</label>
//               <div className="cost-value">${currentOperationsCost.toFixed(2)}</div>
//             </div>
//             <div className="cost-display">
//               <label>Materials Cost</label>
//               <div className="cost-value">${currentMaterialCost.toFixed(2)}</div>
//             </div>
//           </div>

//           <div className="cost-row">
//             <Input
//               label="Overhead Cost ($)"
//               name="overhead"
//               type="number"
//               value={formData.overhead}
//               onChange={handleInputChange}
//               min="0"
//               step="0.01"
//               placeholder="e.g., 8"
//             />
//             <div className="cost-display">
//               <label>Barber Cost (Auto-calculated)</label>
//               {/* <div className="cost-value barber-cost">${currentBarberCost.toFixed(2)}</div> */}
//               <div className="cost-value barber-cost">${(currentOperationsCost / 2).toFixed(2)}</div>

              
//             </div>
//           </div>

//           <div className="cost-summary">
//             {/* <div className="cost-row-summary">
//               <span>Hairstyle Price:</span>
//               <span>${currentHairstylePrice.toFixed(2)}</span>
//             </div> */}
//             <div className="cost-row-summary">
//               <span>Operations:</span>
//               <span>${currentOperationsCost.toFixed(2)}</span>
//             </div>
//             <div className="cost-row-summary">
//               <span>+ Materials:</span>
//               <span>${currentMaterialCost.toFixed(2)}</span>
//             </div>
//             <div className="cost-row-summary">
//               <span>+ Overhead:</span>
//               <span>${currentOverhead.toFixed(2)}</span>
//             </div>
//             <div className="cost-row-summary divider">
//               <span>= Total:</span>
//               <span>${(currentOperationsCost + currentMaterialCost + currentOverhead).toFixed(2)}</span>
//             </div>
//             {/* <div className="cost-row-summary highlight">
//               <span>👤 Barber (50%):</span>
//               <span>${currentBarberCost.toFixed(2)}</span>
//             </div>
//             <div className="cost-row-summary highlight">
//               <span>🏪 Shop (50%):</span>
//               <span>${shopProfit.toFixed(2)}</span>
//             </div> */}
//           </div>
//         </Card>

// <Card title="Operations">
//   <p className="hint">Enter OPERATIONS you want to use in this service</p>
//   <div className="operations-list">
//     {operations.map((operation) => (
//       <div key={operation._id} className="operation-item">
//         <span className="operation-name">
//           {operation.name} (${operation.price}) - {operation.duration}min
//         </span>
//         <input
//           type="checkbox"
//           className="operation-checkbox"
//           checked={selectedOperations.includes(operation._id)}
//           onChange={() => handleOperationChange(operation._id)}
//         />
//       </div>
//     ))}
//   </div>

//   {selectedOperations.length > 0 && (
//     <div className="selected-operations">
//       <h4>Selected Operations:</h4>
//       {selectedOperations.map((opId) => {
//         const op = operations.find((o) => o._id === opId);
//         if (!op) return null;
//         return (
//           <div key={opId} className="selected-operation">
//             <span>
//               {op.name} - ${op.price} ({op.duration}min)
//             </span>
//           </div>
//         );
//       })}
//     </div>
//   )}
// </Card>

//         <Card title="Materials Used">
//           <p className="hint">Enter QUANTITIES FOR MATERIALS you want to use in this service</p>
          
//           <div className="materials-list">
//             {materials.map((material) => (
//               <div key={material._id} className="material-item">
//                 <span className="material-name">
//                   {material.name} (${material.price}/{material.unit}) - Available: {material.quantity}
//                 </span>
//                 <input
//                   type="number"
//                   min="0"
//                   step="0.01"
//                   className="material-quantity"
//                   placeholder="Qty"
//                   value={materialQuantities[material._id] || ''}
//                   onChange={(e) => handleMaterialQuantityChange(material._id, e.target.value)}
//                 />
//               </div>
//             ))}
//           </div>

//           {Object.keys(materialQuantities).filter(id => {
//             const qty = materialQuantities[id];
//             return qty !== '' && parseFloat(qty) > 0;
//           }).length > 0 && (
//             <div className="selected-materials">
//               <h4>Materials to be used in this service:</h4>
//               {Object.keys(materialQuantities).map((materialId) => {
//                 const quantity = materialQuantities[materialId];
//                 const numQuantity = parseFloat(quantity);
//                 if (quantity === '' || isNaN(numQuantity) || numQuantity <= 0) return null;
//                 const material = materials.find((m) => m._id === materialId);
//                 if (!material) return null;
//                 return (
//                   <div key={materialId} className="selected-material">
//                     <span>
//                       {material.name} - {numQuantity} {material.unit} (${(numQuantity * material.price).toFixed(2)})
//                     </span>
//                   </div>
//                 );
//               })}
//             </div>
//           )}
//         </Card>

//         {/* {error && <div className="error-message">{error}</div>} */}
//         {error && (
//   <div className="error-message">
//     <div className="error-message-title">{error}</div>
//     {validationErrors && validationErrors.length > 0 && (
//       <ul className="error-details">
//         {validationErrors.map((err, idx) => (
//           <li key={idx} className="error-detail-item">
//             <strong>{err.name || 'Unknown material'}:</strong>{' '}
//             required {err.required}, available {err.available}
//             {err.reason && <span className="error-reason"> — {err.reason}</span>}
//           </li>
//         ))}
//       </ul>
//     )}
//   </div>
// )}

//         <div className="button-group">
//           <Button type="button" variant="secondary" onClick={goBackToBarber}>
//             ← Back to Barber
//           </Button>
//           {/* <Button
//             type="submit"
//             variant="success"
//             disabled={submitting}
//           >
//             {submitting ? 'Creating...' : '✅ Create Service'}
//           </Button> */}
//           <Button
//   type="submit"
//   variant="success"
//   disabled={submitting}
// >
//   {submitting
//     ? (serviceId ? 'Saving...' : 'Creating...')
//     : (serviceId ? '💾 Save Changes' : '✅ Create Service')}
// </Button>
//         </div>
//       </form>
//     </div>
//   );
// };

// export default Service;