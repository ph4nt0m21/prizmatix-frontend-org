import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import { toast } from 'react-toastify';
import { GetAllOrganizationEventsAPI, DeleteEventAPI, RestoreEventAPI, GetEventStatusAPI, GetEventDashboardAPI } from '../../services/allApis';
import LoadingSpinner from '../../components/common/loadingSpinner/loadingSpinner';
import EventHeaderNav from '../../pages/events/components/eventHeaderNav'; // Adjust path if necessary
import EventLinkQrModal from './components/eventLinkQrModal';
import styles from './eventsPage.module.scss';
import { getUserData } from '../../utils/authUtil';
import { copyPublicEventLink } from '../../utils/eventLinkUtil';
import { getPublishedEventTimingStatus } from './eventStatusUtils';
import {
  ART_PLACEHOLDER_THUMBNAIL,
  applyArtImageFallback,
} from '../../constants/artImagePlaceholders';

const EventsPage = () => {
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [currentFilter, setCurrentFilter] = useState('All Events');
  const [searchQuery, setSearchQuery] = useState('');

  const [openMenuId, setOpenMenuId] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [eventToDelete, setEventToDelete] = useState(null);
  const [qrEvent, setQrEvent] = useState(null);

  const filterOptions = ['All Events', 'Live Events', 'Drafts', 'Paused', 'Archive', 'Deleted'];
  const userId = Cookies.get('userId');

  const isPendingDeletion = (event) => Boolean(event?.pendingDeletionAt);
  const activeEvents = events.filter((event) => !isPendingDeletion(event));

  const liveCount = activeEvents.filter(event => event.status === 'LIVE').length;
  const draftCount = activeEvents.filter(event => event.status === 'DRAFT').length;
  const pausedCount = activeEvents.filter(event => event.status === 'Paused').length;
  const archiveCount = activeEvents.filter(event => event.status === 'PAST').length;
  const deletedCount = events.filter(isPendingDeletion).length;

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [events, currentFilter, searchQuery]);

  // Close action menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openMenuId && !event.target.closest(`.${styles.actionsMenuContainer}`)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openMenuId]);

  const fetchEvents = async () => {
    try {
      setIsLoading(true);
      const userData = getUserData();
      const organizationId = userData?.organizationId;

      if (!organizationId) {
        setError('Organisation ID not found. Please login again.');
        setIsLoading(false);
        return;
      }

      const params = { page: 0, size: 100, sort: 'startDate,desc' };
      const response = await GetAllOrganizationEventsAPI(organizationId, params);
      const initialEvents = response.data || [];

      const eventsWithStatusAndSales = await Promise.all(
        initialEvents.map(async (event) => {
          try {
            const statusResponse = await GetEventStatusAPI(event.id);
            const isPublished = statusResponse.data?.step8Completed || false;

            let status = 'DRAFT';
            if (event.pendingDeletionAt) {
              status = 'DELETED';
            } else if (isPublished) {
              status = getPublishedEventTimingStatus(event);
            }

            const dashboardResponse = await GetEventDashboardAPI(event.id);
            const totalTicketsIssued = dashboardResponse.data?.totalTicketsIssued || 0;
            const totalTicketCapacity = dashboardResponse.data?.totalTicketCapacity || 0;
            // "Gross" column: ticket value after refunds, before fees (revenue is the organiser's net).
            const revenue = dashboardResponse.data?.grossTicketSales ?? dashboardResponse.data?.revenue ?? 0;

            return {
              ...event,
              status,
              totalTicketsIssued,
              totalTicketCapacity,
              revenue,
            };
          } catch (statusError) {
            console.error(`Failed to get status or dashboard for event ${event.id}:`, statusError);
            return { ...event, status: 'DRAFT', totalTicketsIssued: 0, totalTicketCapacity: 0, revenue: 0 };
          }
        })
      );

      setEvents(eventsWithStatusAndSales);
      setError(null);
    } catch (error) {
      console.error('Error fetching events:', error);
      setError('Failed to load events. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...events];

    if (currentFilter === 'Deleted') {
      filtered = filtered.filter(isPendingDeletion);
    } else {
      filtered = filtered.filter((event) => !isPendingDeletion(event));
      if (currentFilter === 'Live Events') {
        filtered = filtered.filter(event => event.status === 'LIVE');
      } else if (currentFilter === 'Drafts') {
        filtered = filtered.filter(event => event.status === 'DRAFT');
      } else if (currentFilter === 'Paused') {
        filtered = filtered.filter(event => event.status === 'Paused');
      } else if (currentFilter === 'Archive') {
        filtered = filtered.filter(event => event.status === 'PAST');
      }
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(event =>
        event.name?.toLowerCase().includes(query)
      );
    }

    setFilteredEvents(filtered);
  };

  const handleFilterClick = (filter) => {
    setCurrentFilter(filter);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleCreateEvent = () => {
    navigate('/events/create/');
  };

  const handleViewEvent = (event) => {
    if (isPendingDeletion(event)) return;
    navigate(`/events/manage/${event.id}/overview`);
  };

  const handleToggleMenu = (e, eventId) => {
    e.stopPropagation();
    setOpenMenuId(openMenuId === eventId ? null : eventId);
  };

  const handleEditEvent = (e, eventId) => {
    e.stopPropagation();
    navigate(`/events/edit-page/${eventId}/1`);
  };

  const handleDeleteClick = (e, event) => {
    e.stopPropagation();
    setEventToDelete(event);
    setShowDeleteConfirm(true);
    setOpenMenuId(null);
  };

  const handleRestoreClick = async (e, event) => {
    e.stopPropagation();
    setOpenMenuId(null);
    try {
      await RestoreEventAPI(event.id);
      toast.success('Event restored successfully');
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, pendingDeletionAt: null, isActive: true, status: item.status === 'DELETED' ? 'DRAFT' : item.status }
            : item
        )
      );
      // Refresh to recompute LIVE/DRAFT/PAST accurately
      fetchEvents();
    } catch (err) {
      console.error('Failed to restore event:', err);
      toast.error(err.response?.data || err.response?.data?.message || 'Failed to restore the event.');
    }
  };

  const handleCopyEventLink = async (e, event) => {
    e.stopPropagation();
    try {
      const copied = await copyPublicEventLink(event);
      if (copied) {
        toast.success('Event link copied');
      } else {
        toast.warning('No public link available for this event yet');
      }
    } catch (err) {
      console.error('Failed to copy event link:', err);
      toast.error('Could not copy event link');
    }
    setOpenMenuId(null);
  };

  const handleOpenQrCode = (e, event) => {
    e.stopPropagation();
    setQrEvent(event);
    setOpenMenuId(null);
  };

  const confirmDeleteEvent = async () => {
    if (!eventToDelete) return;
    try {
      const currentUserId = getUserData()?.id || userId;
      if (!currentUserId) {
        setError("User ID not found. Cannot delete event.");
        setShowDeleteConfirm(false);
        return;
      }
      await DeleteEventAPI(eventToDelete.id, currentUserId);
      const pendingAt = new Date().toISOString();
      setEvents((prevEvents) =>
        prevEvents.map((e) =>
          e.id === eventToDelete.id
            ? { ...e, pendingDeletionAt: pendingAt, isActive: false, status: 'DELETED' }
            : e
        )
      );
      toast.success('Event moved to Deleted. You can restore it within 30 days.');
      setShowDeleteConfirm(false);
      setEventToDelete(null);
      setCurrentFilter('Deleted');
    } catch (err) {
      console.error('Failed to delete event:', err);
      setError(err.response?.data?.message || err.response?.data || 'Failed to delete the event.');
      setShowDeleteConfirm(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'LIVE': return styles.liveBadge;
      case 'DRAFT': return styles.draftBadge;
      case 'PAST': return styles.pastBadge;
      case 'DELETED': return styles.deletedBadge;
      default: return '';
    }
  };

  const formatTicketSales = (event) => {
    const sold = event.totalTicketsIssued || 0;
    const total = event.totalTicketCapacity || 0;
    if (total === 0) return `${sold}/-`;
    return `${sold}/${total}`;
  };

  const calculateGrossRevenue = (event) => {
    const revenue = event.revenue || 0;
    return revenue.toLocaleString('en-NZ', {
      style: 'currency',
      currency: 'NZD',
    });
  };

  const formatEventDate = (event) => {
    if (!event.startDate) return 'TBD';
    const date = new Date(event.startDate);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (isLoading && events.length === 0) {
    return <div className={styles.loadingContainer}><LoadingSpinner size="large" /></div>;
  }

  return (
    <>
      <EventHeaderNav>
        <div className={styles.pageTitle}>
          <h1>Your Events</h1>
        </div>
        <div className={styles.headerActions}>
          {/* <div className={styles.searchContainer}>
            <input
              type="text"

              className={styles.searchInput}
              value={searchQuery}
              onChange={handleSearchChange}
            />
            <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24"><path d="M15.5 14H14.71L14.43 13.73C15.41 12.59 16 11.11 16 9.5C16 5.91 13.09 3 9.5 3C5.91 3 3 5.91 3 9.5C3 13.09 5.91 16 9.5 16C11.11 16 12.59 15.41 13.73 14.43L14 14.71V15.5L19 20.49L20.49 19L15.5 14ZM9.5 14C7.01 14 5 11.99 5 9.5C5 7.01 7.01 5 9.5 5C11.99 5 14 7.01 14 9.5C14 11.99 11.99 14 9.5 14Z" fill="currentColor"/></svg>
          </div> */}
          <button className={styles.createEventButton} onClick={handleCreateEvent}>
            + Create Event
          </button>
        </div>
      </EventHeaderNav>
      <div className={styles.pageWrapper}>
        <aside className={styles.sidebarInnerCard}>
          <h2 className={styles.sidebarTitle}>Manage Event</h2>
          <nav className={styles.filterNav}>
            {filterOptions.map(filter => {
              let count;
              switch (filter) {
                case 'All Events': count = activeEvents.length; break;
                case 'Live Events': count = liveCount; break;
                case 'Drafts': count = draftCount; break;
                case 'Paused': count = pausedCount; break;
                case 'Archive': count = archiveCount; break;
                case 'Deleted': count = deletedCount; break;
                default: count = 0;
              }
              return (
                <button
                  key={filter}
                  className={`${styles.filterItem} ${currentFilter === filter ? styles.activeFilter : ''}`}
                  onClick={() => handleFilterClick(filter)}
                >
                  {filter}
                  <span>{count}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className={styles.mainContent}>
          {error && <div className={styles.errorMessage}>{error}</div>}

          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Status</th>
                  <th>Issued</th>
                  <th>Gross</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.length > 0 ? (
                  filteredEvents.map(event => {
                    const eventDate = formatEventDate(event);
                    return (
                      <tr key={event.id} className={styles.eventRow} onClick={() => handleViewEvent(event)}>
                        <td>
                          <div className={styles.eventInfoCell}>
                            <div className={styles.eventThumbnail}>
                              <img 
                                src={event.bannerImage || ART_PLACEHOLDER_THUMBNAIL} 
                                alt={event.name}
                                onError={(e) =>
                                  applyArtImageFallback(e, ART_PLACEHOLDER_THUMBNAIL)
                                }
                              />
                            </div>
                            <div className={styles.eventDetails}>
                              <h3 className={styles.eventName}>{event.name}</h3>
                              <p className={styles.eventLocation}>
                                {event.location?.city}{event.location?.city && ', '}{event.location?.country}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className={styles.statusCell}>
                            <span className={`${styles.statusBadge} ${getStatusBadgeClass(event.status)}`}>
                              {event.status}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.soldCell}>
                            <span>{formatTicketSales(event)}</span>
                            <div className={styles.salesProgress}>
                              <div
                                className={styles.progressBar}
                                style={{
                                  width: `${
                                    event.totalTicketCapacity > 0
                                      ? (event.totalTicketsIssued / event.totalTicketCapacity) * 100
                                      : 0
                                  }%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className={styles.grossCell}>
                            <span>{calculateGrossRevenue(event)}</span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.dateCell}>
                            <span>{eventDate}</span>
                          </div>
                        </td>

                        <td className={styles.actionsCellTd}>
                          <div className={styles.actionsCell}>
                            <div className={styles.actionsMenuContainer}>
                              <button className={styles.actionsButton} onClick={(e) => handleToggleMenu(e, event.id)}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="1.5" fill="#6B7280"/><circle cx="12" cy="12" r="1.5" fill="#6B7280"/><circle cx="12" cy="19" r="1.5" fill="#6B7280"/></svg>
                              </button>

                              {openMenuId === event.id && (
                                <div className={styles.actionsMenu}>
                                  {isPendingDeletion(event) ? (
                                    <button onClick={(e) => handleRestoreClick(e, event)}>Restore</button>
                                  ) : (
                                    <>
                                      <button onClick={(e) => handleCopyEventLink(e, event)}>Copy event link</button>
                                      <button onClick={(e) => handleOpenQrCode(e, event)}>Event QR Code</button>
                                      <button onClick={(e) => handleEditEvent(e, event.id)}>Edit</button>
                                      <button onClick={(e) => handleDeleteClick(e, event)} className={styles.deleteAction}>Delete</button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6">
                      <div className={styles.noEventsMessage}>
                        No events found for the selected filter.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className={styles.mobileCardList}>
            {filteredEvents.length > 0 ? (
              filteredEvents.map(event => {
                const eventDate = formatEventDate(event);
                return (
                  <div key={event.id} className={styles.eventCard} onClick={() => handleViewEvent(event)}>
                    <div className={styles.cardHeader}>
                      <div className={styles.cardThumbnail}>
                        <img 
                          src={event.bannerImage || ART_PLACEHOLDER_THUMBNAIL} 
                          alt={event.name}
                          onError={(e) =>
                            applyArtImageFallback(e, ART_PLACEHOLDER_THUMBNAIL)
                          }
                        />
                      </div>
                      <div className={styles.cardInfo}>
                        <h3 className={styles.cardEventName}>{event.name}</h3>
                        <p className={styles.cardEventLocation}>
                          {event.location?.city}{event.location?.city && ', '}{event.location?.country}
                        </p>
                      </div>
                      <div className={styles.cardActions}>
                        <span className={`${styles.statusBadge} ${getStatusBadgeClass(event.status)}`}>
                          {event.status}
                        </span>
                        <div className={styles.actionsMenuContainer}>
                          <button className={styles.actionsButton} onClick={(e) => handleToggleMenu(e, event.id)}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="1.5" fill="#6B7280"/><circle cx="12" cy="12" r="1.5" fill="#6B7280"/><circle cx="12" cy="19" r="1.5" fill="#6B7280"/></svg>
                          </button>
                          {openMenuId === event.id && (
                            <div className={styles.actionsMenu}>
                              {isPendingDeletion(event) ? (
                                <button onClick={(e) => handleRestoreClick(e, event)}>Restore</button>
                              ) : (
                                <>
                                  <button onClick={(e) => handleCopyEventLink(e, event)}>Copy event link</button>
                                  <button onClick={(e) => handleOpenQrCode(e, event)}>Event QR Code</button>
                                  <button onClick={(e) => handleEditEvent(e, event.id)}>Edit</button>
                                  <button onClick={(e) => handleDeleteClick(e, event)} className={styles.deleteAction}>Delete</button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className={styles.cardStats}>
                      <div className={styles.cardStat}>
                        <span className={styles.cardStatLabel}>Issued</span>
                        <span className={styles.cardStatValue}>{formatTicketSales(event)}</span>
                        <div className={styles.salesProgress}>
                          <div
                            className={styles.progressBar}
                            style={{
                              width: `${
                                event.totalTicketCapacity > 0
                                  ? (event.totalTicketsIssued / event.totalTicketCapacity) * 100
                                  : 0
                              }%`,
                            }}
                          ></div>
                        </div>
                      </div>
                      <div className={styles.cardStat}>
                        <span className={styles.cardStatLabel}>Gross</span>
                        <span className={styles.cardStatValue}>{calculateGrossRevenue(event)}</span>
                      </div>
                      <div className={styles.cardStat}>
                        <span className={styles.cardStatLabel}>Date</span>
                        <span className={styles.cardStatValue}>{eventDate}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className={styles.noEventsMessage}>
                No events found for the selected filter.
              </div>
            )}
          </div>
        </main>
        {showDeleteConfirm && (
          <div className={styles.deleteModalOverlay}>
            <div className={styles.deleteModal}>
              <h3>Confirm Deletion</h3>
              <p>
                Are you sure you want to delete the event &quot;{eventToDelete?.name}&quot;?
                It will move to Deleted for 30 days and can be restored during that time.
                After 30 days it will be permanently removed from your lists.
              </p>
              <div className={styles.deleteModalActions}>
                <button onClick={() => setShowDeleteConfirm(false)} className={styles.cancelButton}>Cancel</button>
                <button onClick={confirmDeleteEvent} className={styles.confirmDeleteButton}>Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Same modal as the event page, so both places show the same QR code. */}
      <EventLinkQrModal
        isOpen={Boolean(qrEvent)}
        onClose={() => setQrEvent(null)}
        eventId={qrEvent?.id}
        eventSlug={qrEvent?.slug}
        eventName={qrEvent?.name}
        isDraft={qrEvent?.status === 'DRAFT'}
      />
    </>
  );
};

export default EventsPage;