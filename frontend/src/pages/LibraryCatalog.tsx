import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BookOpen, Plus, MapPin, Hash, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { SearchInput } from '@/components/ui/search-input';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageShell } from '@/components/shared/PageShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { DataPagination } from '@/components/shared/DataPagination';
import { useAuth } from '@/contexts/AuthContext';
import { hasAnyRole } from '@/lib/rbac';
import { extractApiErrorMessage } from '@/lib/utils';
import { useLibraryBooks, useCreateLibraryBook } from '@/features/library/hooks';

const PAGE_SIZE = 9;

export default function LibraryCatalog() {
  const { user, role: activeRole } = useAuth();
  const canManage = hasAnyRole(user, ['librarian', 'admin'], activeRole);

  const { data: books = [], isLoading, isError, refetch } = useLibraryBooks();
  const createBook = useCreateLibraryBook();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('');
  const [totalCopies, setTotalCopies] = useState('5');
  const [rackLocation, setRackLocation] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>();
    books.forEach((book) => {
      if (book.category?.trim()) set.add(book.category.trim());
    });
    return Array.from(set).sort();
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      const matchesSearch =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.isbn.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === 'all' || book.category === selectedCategory;
      const matchesAvailability = !availableOnly || book.availableCopies > 0;
      return matchesSearch && matchesCategory && matchesAvailability;
    });
  }, [books, searchQuery, selectedCategory, availableOnly]);

  const paginatedBooks = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredBooks.slice(start, start + PAGE_SIZE);
  }, [filteredBooks, page]);

  const resetAddForm = () => {
    setIsbn('');
    setTitle('');
    setAuthor('');
    setCategory('');
    setTotalCopies('5');
    setRackLocation('');
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const copies = Number.parseInt(totalCopies, 10);
    if (!Number.isInteger(copies) || copies < 1) {
      toast.error('Total copies must be a positive integer.');
      return;
    }

    try {
      await createBook.mutateAsync({
        isbn: isbn.trim(),
        title: title.trim(),
        author: author.trim(),
        category: category.trim() || undefined,
        totalCopies: copies,
        rackLocation: rackLocation.trim() || undefined,
      });
      toast.success(`"${title.trim()}" added to library catalog.`);
      resetAddForm();
      setIsAddOpen(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to add book to catalog.'));
    }
  };

  return (
    <PageShell
      title="Book Catalog"
      subtitle="Search titles, check shelf locations, and inspect copy availability"
      icon={BookOpen}
      actions={
        canManage ? (
          <Button onClick={() => setIsAddOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Book
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            containerClassName="flex-1"
            placeholder="Search by title, author, or ISBN..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearchQuery('');
              setPage(1);
            }}
          />
          <Select
            value={selectedCategory}
            onValueChange={(val) => {
              setSelectedCategory(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant={availableOnly ? 'default' : 'outline'}
            className="gap-2 shrink-0"
            onClick={() => {
              setAvailableOnly((prev) => !prev);
              setPage(1);
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            Available Only
          </Button>
        </div>

        {isLoading ? (
          <CardListSkeleton count={5} />
        ) : isError ? (
          <ErrorState
            title="Failed to load book catalog"
            onRetry={() => refetch()}
          />
        ) : filteredBooks.length === 0 ? (
          <EmptyState
            asCard
            icon={BookOpen}
            title="No books match your filters"
            description="Try adjusting your search keywords, category, or availability toggle."
            action={
              canManage
                ? {
                    label: 'Add Book',
                    onClick: () => setIsAddOpen(true),
                    icon: Plus,
                  }
                : undefined
            }
          />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {paginatedBooks.map((book) => {
                const total = book.totalCopies ?? book.availableCopies;
                const availPct =
                  total > 0 ? Math.round((book.availableCopies / total) * 100) : 0;
                return (
                  <Card
                    key={book.id}
                    className="border-2 border-border/60 hover:border-primary/40 transition-colors"
                  >
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display font-semibold text-base text-foreground line-clamp-2">
                            {book.title}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-0.5 truncate">
                            {book.author}
                          </p>
                        </div>
                        {book.category && (
                          <Badge variant="secondary" className="shrink-0">
                            {book.category}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Hash className="w-3.5 h-3.5" /> {book.isbn}
                        </span>
                        {book.rackLocation && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> {book.rackLocation}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-border/50">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground font-medium">
                            Copy Availability
                          </span>
                          <StatusBadge
                            variant={book.availableCopies > 0 ? 'success' : 'destructive'}
                            label={`${book.availableCopies} / ${total} available`}
                          />
                        </div>
                        <Progress
                          value={availPct}
                          size="sm"
                          variant={
                            book.availableCopies === 0
                              ? 'destructive'
                              : availPct < 30
                                ? 'warning'
                                : 'success'
                          }
                        />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <DataPagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={filteredBooks.length}
              onPageChange={setPage}
              itemLabel="books"
            />
          </>
        )}
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Add Book to Catalog</DialogTitle>
            <DialogDescription>
              Register a new book title and its available shelf copies.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddBook} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="book-isbn">ISBN *</Label>
                <Input
                  id="book-isbn"
                  required
                  placeholder="978-0132350884"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="book-category">Category</Label>
                <Input
                  id="book-category"
                  placeholder="Computer Science"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="book-title">Title *</Label>
              <Input
                id="book-title"
                required
                placeholder="Clean Code"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="book-author">Author *</Label>
              <Input
                id="book-author"
                required
                placeholder="Robert C. Martin"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="book-copies">Total Copies *</Label>
                <Input
                  id="book-copies"
                  type="number"
                  min={1}
                  required
                  value={totalCopies}
                  onChange={(e) => setTotalCopies(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="book-rack">Rack Location</Label>
                <Input
                  id="book-rack"
                  placeholder="Rack B-12"
                  value={rackLocation}
                  onChange={(e) => setRackLocation(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddOpen(false)}
                disabled={createBook.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createBook.isPending}>
                {createBook.isPending ? <Spinner size="sm" className="text-current" /> : 'Add Book'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
