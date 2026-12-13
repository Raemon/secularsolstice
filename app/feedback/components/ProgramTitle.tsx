const ProgramTitle = ({title, suffix}:{title: string, suffix: string}) => {
  return <h2 className="text-3xl sm:text-4xl text-center my-6 sm:my-12 font-semibold font-georgia text-balance">{title} {suffix}</h2>
}

export default ProgramTitle;

