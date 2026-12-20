import { useCallback, useEffect, useState } from 'react';

export const DEFAULT_SERVICE_CITY = 'Muzaffarpur, Bihar';

export const POPULAR_SERVICE_CITIES = [
  DEFAULT_SERVICE_CITY,
  'Patna, Bihar',
  'Bhopal, Madhya Pradesh',
  'Indore, Madhya Pradesh',
  'Delhi, Delhi',
  'Mumbai, Maharashtra',
  'Pune, Maharashtra',
  'Jaipur, Rajasthan',
  'Lucknow, Uttar Pradesh',
  'Bengaluru, Karnataka',
  'Hyderabad, Telangana',
  'Kolkata, West Bengal',
];

const findCurrentCity = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) {
    reject(new Error('This browser does not support location detection.'));
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      try {
        const query = new URLSearchParams({
          format: 'jsonv2',
          addressdetails: '1',
          zoom: '10',
          lat: String(coords.latitude),
          lon: String(coords.longitude),
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`);
        if (!response.ok) throw new Error('Could not look up your city. Check your internet connection.');

        const result = await response.json();
        const address = result.address || {};
        const place = address.city || address.town || address.village || address.municipality || address.suburb || address.county || address.state_district;
        if (!place) throw new Error('GPS found your position, but the city name was unavailable.');
        resolve([place, address.state].filter(Boolean).join(', '));
      } catch (error) {
        reject(error);
      }
    },
    (error) => {
      if (error.code === 1) reject(new Error('Allow Location for this site in your browser settings, then try again.'));
      else if (error.code === 2) reject(new Error('Device location is unavailable. Turn on Windows Location Services and try again.'));
      else if (error.code === 3) reject(new Error('Location lookup timed out. Try again.'));
      else reject(new Error('Could not detect location. Check browser permission and internet connection.'));
    },
    { enableHighAccuracy: false, timeout: 30000, maximumAge: 0 }
  );
});

export const useServiceLocation = () => {
  const [city, setCityState] = useState(() => localStorage.getItem('serveadda_city') || DEFAULT_SERVICE_CITY);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');

  const setCity = useCallback((nextCity) => {
    const value = String(nextCity || '').trim();
    if (!value) return;
    setCityState(value);
    localStorage.setItem('serveadda_city', value);
    setLocationMessage('');
  }, []);

  const detectLocation = useCallback(async () => {
    setLocating(true);
    setLocationMessage('Detecting your current location…');
    try {
      const detectedCity = await findCurrentCity();
      setCity(detectedCity);
      setLocationMessage('Current location updated.');
      return detectedCity;
    } catch (error) {
      setLocationMessage(error.message || 'Could not detect location.');
      return null;
    } finally {
      setLocating(false);
    }
  }, [setCity]);

  useEffect(() => {
    const timer = window.setTimeout(() => { detectLocation(); }, 250);
    return () => window.clearTimeout(timer);
  }, [detectLocation]);

  return { city, setCity, locating, locationMessage, detectLocation };
};
