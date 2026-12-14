import PageTitle from '@/app/components/PageTitle';

const ProgramTitle = ({title, suffix}:{title: string, suffix: string}) => <PageTitle>{title} {suffix}</PageTitle>;

export default ProgramTitle;
