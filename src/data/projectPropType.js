import PropTypes from 'prop-types';

const projectPropType = PropTypes.shape({
  slug: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  tags: PropTypes.arrayOf(PropTypes.string).isRequired,
  demoEmbed: PropTypes.string,
  code: PropTypes.string,
});

export default projectPropType;
