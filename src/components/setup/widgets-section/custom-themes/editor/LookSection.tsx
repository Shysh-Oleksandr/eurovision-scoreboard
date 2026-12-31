import React from 'react';

import BackgroundPictures from './BackgroundPictures';
import BaseThemeField from './BaseThemeField';
import InterfaceColorField from './InterfaceColorField';

type LookSectionProps = React.ComponentProps<typeof BackgroundPictures>;

/** The base theme, the background and the interface's colour. */
const LookSection: React.FC<LookSectionProps> = (props) => (
  <>
    <BaseThemeField />
    <BackgroundPictures {...props} />
    <InterfaceColorField />
  </>
);

export default LookSection;
