import React from 'react';
import PropTypes from 'prop-types';
import ProjectCard from '../ProjectCard';
import projectPropType from '../../data/projectPropType';
import styles from './index.module.scss';

export default function ProjectGrid({ projects = [] }) {
  return (
    <section className={styles.grid}>
      {projects.map((p) => (
        <ProjectCard key={p.slug} project={p} />
      ))}
    </section>
  );
}

ProjectGrid.propTypes = {
  projects: PropTypes.arrayOf(projectPropType),
};
