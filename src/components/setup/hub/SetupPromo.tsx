'use client';
import React, { useState } from 'react';

import AppPromoCard from '@/components/appPromo/AppPromoCard';
import YourYearHubCard, {
  useYourYearCardYear,
} from '@/components/yourYear/YourYearHubCard';

/**
 * One card about something else at a time, or they push the lineup off a
 * phone's first screen: Your year while it's on, else the app. Hiding Your
 * year doesn't bring the app's card in its place; that one waits for the
 * next visit.
 */
const SetupPromo: React.FC = () => {
  const offersYear = useYourYearCardYear() !== null;
  const [hadYear, setHadYear] = useState(offersYear);

  if (offersYear && !hadYear) setHadYear(true);

  if (offersYear) return <YourYearHubCard />;

  return hadYear ? null : <AppPromoCard />;
};

export default SetupPromo;
