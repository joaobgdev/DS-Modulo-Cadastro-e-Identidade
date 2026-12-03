import { useEffect, useRef, useState } from 'react';
import type { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import type { BasicData } from './registration-model';

type ViaCepResponse = {
  erro?: boolean | string;
  logradouro?: unknown;
  localidade?: unknown;
  uf?: unknown;
};

export function usePatientAddress(
  cep: string,
  getValues: UseFormGetValues<BasicData>,
  setValue: UseFormSetValue<BasicData>,
) {
  const automaticStreet = useRef('');
  const automaticCity = useRef('');
  const automaticState = useRef('');
  const [result, setResult] = useState<{ cep: string; message: string }>();

  useEffect(() => {
    if (!/^\d{5}-\d{3}$/.test(cep)) return;

    const controller = new AbortController();
    const initialStreet = getValues('street');
    const initialCity = getValues('city');
    const initialState = getValues('state');
    const isCurrent = () => !controller.signal.aborted && getValues('cep') === cep;
    const unavailable = 'Não foi possível consultar o CEP. Você pode preencher rua, cidade e estado.';
    const timeout = window.setTimeout(() => {
      if (isCurrent()) setResult({ cep, message: unavailable });
      controller.abort();
    }, 8000);

    async function lookup() {
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep.replace('-', '')}/json/`, { signal: controller.signal });
        if (!response.ok) throw new Error('Falha na consulta de CEP.');
        const data: ViaCepResponse = await response.json();
        if (!isCurrent()) return;

        if (data.erro === true || data.erro === 'true') {
          setResult({ cep, message: 'CEP não encontrado. Confira ou preencha rua, cidade e estado.' });
          return;
        }

        const street = typeof data.logradouro === 'string' ? data.logradouro.trim() : '';
        const city = typeof data.localidade === 'string' ? data.localidade.trim() : '';
        const state = typeof data.uf === 'string' ? data.uf.trim().toUpperCase() : '';
        if (street && getValues('street') === initialStreet && (!initialStreet || initialStreet === automaticStreet.current)) {
          setValue('street', street, { shouldValidate: true });
          automaticStreet.current = street;
        }
        if (city && getValues('city') === initialCity && (!initialCity || initialCity === automaticCity.current)) {
          setValue('city', city, { shouldValidate: true });
          automaticCity.current = city;
        }
        if (state && getValues('state') === initialState && (!initialState || initialState === automaticState.current)) {
          setValue('state', state, { shouldValidate: true });
          automaticState.current = state;
        }
        const hasAddressParts = (['street', 'city', 'state'] as const).every(field => getValues(field).trim());
        setResult({
          cep,
          message: hasAddressParts ? '' : 'Preencha a rua, cidade e estado do seu endereço.',
        });
      } catch {
        if (isCurrent()) setResult({ cep, message: unavailable });
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void lookup();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [cep, getValues, setValue]);

  return {
    message: result?.cep === cep ? result.message : '',
    markStreetEdited: () => { automaticStreet.current = ''; },
    markCityEdited: () => { automaticCity.current = ''; },
    markStateEdited: () => { automaticState.current = ''; },
  };
}
