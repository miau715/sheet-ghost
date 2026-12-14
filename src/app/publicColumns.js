// Local and federated timelines are the same block with a different source.
import { h } from 'preact';
import { PublicColumn } from '../columns/TimelineColumns.jsx';

export const LocalColumn = (props) => h(PublicColumn, { ...props, local: true });
export const FederatedColumn = (props) => h(PublicColumn, { ...props, local: false });
