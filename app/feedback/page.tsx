import { FeedbackProgramList } from "./FeedbackProgramList";
import PageTitle from "../components/PageTitle";

const FeedbackPage = () => {
  return <div className="sm:px-4">
    <PageTitle>Feedback</PageTitle>
    <FeedbackProgramList />
  </div>;
};

export default FeedbackPage;
