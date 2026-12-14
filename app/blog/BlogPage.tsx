'use client';
import { useEffect, useState, useMemo, useRef } from 'react';
import BlogPostPreview from './BlogPostPreview';
import Tooltip from '../components/Tooltip';
import PageTitle from '../components/PageTitle';
import SortDropdown from '../components/SortDropdown';
import { toggleButtonClass } from '../components/toolbarButtonClass';
import SearchInput from '../songs/SearchInput';

type BlogSortOption = 'recent' | 'top-karma';

const BLOG_SORT_CHOICES: { value: BlogSortOption; label: string }[] = [
  { value: 'recent', label: 'Recent' },
  { value: 'top-karma', label: 'Top karma' },
];

export interface BlogPost {
  title: string;
  link: string;
  pubDate: string;
  description: string;
  htmlHighlight?: string;
  source: 'lesswrong' | 'secularsolstice';
  author?: string;
  karma?: number;
}

type BlogPageProps = {
  initialPosts?: BlogPost[];
};

const BlogPage = ({ initialPosts }: BlogPageProps = {}) => {
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts || []);
  const [isLoading, setIsLoading] = useState(!initialPosts);
  const [error, setError] = useState<string | null>(null);
  const [showLW, setShowLW] = useState(true);
  const [showSS, setShowSS] = useState(true);
  const [search, setSearch] = useState('');
  const [sortOption, setSortOption] = useState<BlogSortOption>('recent');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredPosts = useMemo(() => {
    let result = posts.filter(post => 
      (post.source === 'lesswrong' && showLW) || (post.source === 'secularsolstice' && showSS)
    );
    if (search.trim()) {
      const lowerSearch = search.toLowerCase();
      result = result.filter(post => 
        post.title.toLowerCase().includes(lowerSearch) || 
        post.description?.toLowerCase().includes(lowerSearch) ||
        post.htmlHighlight?.toLowerCase().includes(lowerSearch)
      );
    }
    return result.sort((a, b) => {
      if (sortOption === 'top-karma') {
        return (b.karma ?? 0) - (a.karma ?? 0);
      }
      return new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime();
    });
  }, [posts, showLW, showSS, search, sortOption]);

  useEffect(() => {
    if (initialPosts) return; // Skip fetch - we have server data
    const fetchPosts = async () => {
      try {
        const response = await fetch('/api/blog');
        if (!response.ok) throw new Error('Failed to fetch blog posts');
        const data = await response.json();
        setPosts(data.posts || []);
      } catch (err) {
        console.error('Error fetching blog posts:', err);
        setError('Failed to load blog posts');
      } finally {
        setIsLoading(false);
      }
    };
    fetchPosts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLoading) {
    return <div className="p-8 text-gray-400">Loading blog posts...</div>;
  }

  if (error) {
    return <div className="p-8 text-red-500">{error}</div>;
  }

  return (
    <div className="max-w-2xl mx-auto px-4">
      <PageTitle>Blog</PageTitle>
      <div className="flex flex-wrap gap-y-2 gap-x-3 items-center sticky top-0 bg-[#11101b] py-3 sm:py-4 mb-6 z-10">
        <SearchInput ref={searchInputRef} placeholder="Search posts..." searchTerm={search} onSearchChange={setSearch} />
        <SortDropdown choices={BLOG_SORT_CHOICES} value={sortOption} onChange={setSortOption} />
        <Tooltip content="Show LessWrong posts" placement="bottom">
          <button onClick={() => setShowLW(!showLW)} aria-pressed={showLW} className={toggleButtonClass(showLW)}>LW {showLW ? '✓' : '○'}</button>
        </Tooltip>
        <Tooltip content="Show posts from the original SecularSolstice.com blog" placement="bottom">
          <button onClick={() => setShowSS(!showSS)} aria-pressed={showSS} className={toggleButtonClass(showSS)}>SS {showSS ? '✓' : '○'}</button>
        </Tooltip>
      </div>
      {filteredPosts.length === 0 ? (
        <div className="text-gray-400">{search ? `No posts match "${search}"` : 'No posts found'}</div>
      ) : (
        <div className="space-y-8">
          {filteredPosts.map((post, i) => (
            <BlogPostPreview key={`${post.source}-${i}`} post={post} />
          ))}
        </div>
      )}
    </div>
  );
};

export default BlogPage;
