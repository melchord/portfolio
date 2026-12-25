import React from 'react';
import PropTypes from 'prop-types';
import styles from './index.module.scss';

export default function CodeBlock({ code = '', language = 'javascript' }) {
  return (
    <pre className={styles.pre}>
      <code>{code}</code>
    </pre>
  );
}

CodeBlock.propTypes = {
  code: PropTypes.string,
  language: PropTypes.string,
};
